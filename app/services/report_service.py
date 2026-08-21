import logging
import math
import shutil
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import httpx
from fastapi import UploadFile
from sqlalchemy.orm import Session

from app import config, detection, priority
from app.models.report import Report, ReportEvent
from app.models.user import User
from app.schemas.report import ReportCreate, ReportUpdate

logger = logging.getLogger("waste.reports")

UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_IMAGE_CONTENT_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024  # 10MB, matches the frontend's own limit

# Nominatim usage policy: max 1 request/second. This is a simple in-process
# throttle -- good enough for a single-worker demo deployment.
_last_geocode_call = 0.0
_GEOCODE_MIN_INTERVAL = 1.0


class ReportValidationError(ValueError):
    """Raised for problems that should surface as 422 to the client."""


def _save_upload_file(upload_file: UploadFile) -> str:
    content_type = (upload_file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise ReportValidationError(
            f"Unsupported image type '{content_type}'. Allowed: PNG, JPG, WEBP."
        )

    # Read once to check size, then reset the stream before saving.
    upload_file.file.seek(0, 2)  # seek to end
    size = upload_file.file.tell()
    upload_file.file.seek(0)
    if size > MAX_IMAGE_SIZE_BYTES:
        raise ReportValidationError("Image must be 10MB or smaller.")
    if size == 0:
        raise ReportValidationError("Uploaded file is empty.")

    suffix = Path(upload_file.filename or "upload.jpg").suffix or ".jpg"
    filename = f"{uuid.uuid4().hex}{suffix}"
    destination = UPLOAD_DIR / filename
    with destination.open("wb") as buffer:
        shutil.copyfileobj(upload_file.file, buffer)

    # Store a URL-relative path -- main.py mounts /uploads to this directory,
    # so this is directly usable by the frontend as <img src={API_URL + image_path}>.
    return f"/uploads/{filename}"


def _geocode_location(latitude: Optional[float], longitude: Optional[float]) -> Optional[str]:
    global _last_geocode_call
    if latitude is None or longitude is None:
        return None

    elapsed = time.monotonic() - _last_geocode_call
    if elapsed < _GEOCODE_MIN_INTERVAL:
        time.sleep(_GEOCODE_MIN_INTERVAL - elapsed)

    try:
        response = httpx.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": latitude, "lon": longitude, "format": "jsonv2"},
            timeout=10.0,
            headers={"User-Agent": "smart-waste-prioritization/1.0"},
        )
        _last_geocode_call = time.monotonic()
        response.raise_for_status()
        payload = response.json()
        return payload.get("display_name")
    except Exception as exc:
        # Failure & Edge Case Handling: log it, never block report submission.
        _last_geocode_call = time.monotonic()
        logger.warning("Reverse geocoding failed for (%s, %s): %s", latitude, longitude, exc)
        return None


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000  # Earth radius in meters
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def find_duplicate_report(db: Session, latitude: float, longitude: float) -> Optional[Report]:
    """Server-side, distance-based duplicate detection. A candidate is an
    existing OPEN (not resolved/completed) report within DEDUP_RADIUS_METERS.
    Returns the closest match, or None. The client can never influence this
    -- merged_report_count is always computed here, never trusted from input."""
    candidates = (
        db.query(Report)
        .filter(Report.latitude.isnot(None))
        .filter(Report.longitude.isnot(None))
        .filter(Report.status.notin_(["resolved", "completed"]))
        .filter(Report.duplicate_of_id.is_(None))  # only match against "primary" reports
        .all()
    )

    best: Optional[Report] = None
    best_distance = config.DEDUP_RADIUS_METERS
    for candidate in candidates:
        distance = _haversine_meters(latitude, longitude, candidate.latitude, candidate.longitude)
        if distance <= best_distance:
            best = candidate
            best_distance = distance
    return best


def _detect_and_score(image_path: str, report_data: ReportCreate, merged_report_count: int) -> dict:
    # image_path here is the URL-relative path; detection needs the real file.
    absolute_path = str(UPLOAD_DIR / Path(image_path).name)
    detection_result = detection.run_detection(absolute_path)
    if detection_result.error:
        raise ReportValidationError(detection_result.error)
    if detection_result.no_waste_detected:
        if not report_data.notes or not report_data.notes.strip():
            raise ReportValidationError(
                "No waste detected in the photo. Please try a clearer image "
                "of the waste site or provide a note describing the waste."
            )

    cleanup_load = detection.cleanup_load_bucket(detection_result)
    detected_category = detection.majority_category(
    detection_result,
    note=report_data.notes,
    )
    pr = priority.compute_priority(
        cleanup_load=cleanup_load,
        detected_category=detected_category,
        context_school=report_data.context_school,
        context_hospital=report_data.context_hospital,
        context_market=report_data.context_market,
        context_crowded=report_data.context_crowded,
        merged_report_count=merged_report_count,
    )

    return {
        "detected_category": detected_category,
        "cleanup_load": cleanup_load,
        "priority_percentage": pr.priority_percentage,
        "priority_level": pr.priority_level,
        "confidence_summary": round(sum(obj.confidence for obj in detection_result.objects) / len(detection_result.objects), 3)
        if detection_result.objects
        else None,
    }


def create_report(db: Session, upload_file: UploadFile, report_data: ReportCreate, current_user: Optional[User]) -> Report:
    image_path = _save_upload_file(upload_file)
    address = _geocode_location(report_data.latitude, report_data.longitude)

    duplicate = None
    if report_data.latitude is not None and report_data.longitude is not None:
        duplicate = find_duplicate_report(db, report_data.latitude, report_data.longitude)

    merged_report_count = (duplicate.merged_report_count + 1) if duplicate else 1
    ai_result = _detect_and_score(image_path, report_data, merged_report_count)

    if duplicate:
        # Merge into the existing open report instead of creating a new row:
        # bump its merged_report_count and recompute priority with the new
        # count (a genuine repeat-report signal, not client-suppliable).
        duplicate.merged_report_count = merged_report_count
        duplicate.priority_percentage = ai_result["priority_percentage"]
        duplicate.priority_level = ai_result["priority_level"]
        db.add(duplicate)
        db.commit()
        db.refresh(duplicate)

        event = ReportEvent(
            report_id=duplicate.id,
            event_type="duplicate_merged",
            actor_id=None,
            details=f"Merged a new nearby report; merged_report_count={merged_report_count}",
        )
        db.add(event)
        db.commit()
        return duplicate

    report = Report(
        image_path=image_path,
        status="pending",
        latitude=report_data.latitude,
        longitude=report_data.longitude,
        address=address,
        detected_category=ai_result["detected_category"],
        cleanup_load=ai_result["cleanup_load"],
        priority_percentage=ai_result["priority_percentage"],
        priority_level=ai_result["priority_level"],
        confidence_summary=ai_result["confidence_summary"],
        notes=report_data.notes,
        context_school=report_data.context_school,
        context_hospital=report_data.context_hospital,
        context_market=report_data.context_market,
        context_crowded=report_data.context_crowded,
        merged_report_count=1,
        created_by_user_id=current_user.id if current_user else None,
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    event = ReportEvent(report_id=report.id, event_type="created", actor_id=current_user.id if current_user else None, details="Report submitted")
    db.add(event)
    db.commit()
    return report


def get_report(db: Session, report_id: int) -> Optional[Report]:
    return db.query(Report).filter(Report.id == report_id).first()


def list_reports(
    db: Session,
    skip: int = 0,
    limit: int = 100,
    status_filter: Optional[str] = None,
    assigned_to_user_id: Optional[int] = None,
) -> tuple[list[Report], int]:
    query = db.query(Report).order_by(Report.priority_percentage.desc(), Report.created_at.desc())
    if status_filter:
        query = query.filter(Report.status == status_filter)
    if assigned_to_user_id is not None:
        query = query.filter(Report.assigned_to_user_id == assigned_to_user_id)
    total = query.count()
    items = query.offset(skip).limit(limit).all()
    return items, total


def list_reports_by_ids(
    db: Session,
    report_ids: list[int],
    created_by_user_id: int,
) -> list[Report]:
    if not report_ids:
        return []

    return (
        db.query(Report)
        .filter(Report.id.in_(report_ids))
        .filter(Report.created_by_user_id == created_by_user_id)
        .order_by(Report.created_at.desc())
        .all()
    )


def update_report(db: Session, report: Report, update_data: ReportUpdate, current_user: User) -> Report:
    for key, value in update_data.model_dump(exclude_unset=True).items():
        setattr(report, key, value)
    report.updated_at = datetime.now(timezone.utc)
    db.add(report)
    db.commit()
    db.refresh(report)

    event = ReportEvent(report_id=report.id, event_type="updated", actor_id=current_user.id, details="Report updated")
    db.add(event)
    db.commit()
    return report


def accept_report(db: Session, report: Report, current_user: User) -> Report:
    if report.status != "pending":
        raise ReportValidationError("Only pending reports can be accepted.")
    report.status = "in_progress"
    report.assigned_to_user_id = current_user.id
    report.accepted_at = datetime.now(timezone.utc)
    db.add(report)
    db.commit()
    db.refresh(report)

    event = ReportEvent(report_id=report.id, event_type="accepted", actor_id=current_user.id, details=f"Accepted by {current_user.email}")
    db.add(event)
    db.commit()
    return report


def assign_report(db: Session, report: Report, assignee: User, current_user: User) -> Report:
    report.assigned_to_user_id = assignee.id
    if report.status == "pending":
        report.status = "in_progress"
    db.add(report)
    db.commit()
    db.refresh(report)

    event = ReportEvent(report_id=report.id, event_type="assigned", actor_id=current_user.id, details=f"Assigned to {assignee.email}")
    db.add(event)
    db.commit()
    return report


def set_eta(db: Session, report: Report, eta_text: str, current_user: User) -> Report:
    report.eta_text = eta_text
    db.add(report)
    db.commit()
    db.refresh(report)

    event = ReportEvent(report_id=report.id, event_type="eta_set", actor_id=current_user.id, details=f"ETA set: {eta_text}")
    db.add(event)
    db.commit()
    return report


def complete_report(
    db: Session,
    report: Report,
    current_user: User,
    notes: Optional[str] = None,
    completion_photo: Optional[UploadFile] = None,
) -> Report:
    if current_user.role == "cleaner" and report.assigned_to_user_id != current_user.id:
        raise ReportValidationError("Only the assigned cleaner can complete this report.")
    if report.status != "in_progress":
        raise ReportValidationError("Only an in-progress report can be completed.")
    if completion_photo is not None:
        report.closing_image_path = _save_upload_file(completion_photo)
    report.status = "resolved"
    report.completed_at = datetime.now(timezone.utc)
    if notes:
        report.notes = f"{report.notes}\n\n[Completion notes] {notes}" if report.notes else f"[Completion notes] {notes}"
    db.add(report)
    db.commit()
    db.refresh(report)

    event = ReportEvent(report_id=report.id, event_type="completed", actor_id=current_user.id, details="Marked completed")
    db.add(event)
    db.commit()
    return report


def get_report_events(db: Session, report_id: int) -> list[ReportEvent]:
    return db.query(ReportEvent).filter(ReportEvent.report_id == report_id).order_by(ReportEvent.created_at.asc()).all()


def build_analytics_summary(db: Session) -> dict:
    reports = db.query(Report).all()
    total_reports = len(reports)
    pending_reports = sum(1 for item in reports if item.status == "pending")
    resolved_reports = sum(1 for item in reports if item.status == "resolved")
    high_priority_reports = sum(1 for item in reports if (item.priority_level or "Low") in {"High", "Very High"})
    avg_priority = sum(item.priority_percentage or 0 for item in reports) / total_reports if total_reports else 0.0
    return {
        "total_reports": total_reports,
        "pending_reports": pending_reports,
        "resolved_reports": resolved_reports,
        "high_priority_reports": high_priority_reports,
        "avg_priority_percentage": round(avg_priority, 2),
        "by_status": {status: sum(1 for item in reports if item.status == status) for status in ["pending", "in_progress", "resolved"]},
        "by_priority_level": {level: sum(1 for item in reports if (item.priority_level or "Low") == level) for level in ["Low", "Medium", "High", "Very High"]},
        "by_category": {
            category: sum(1 for item in reports if item.detected_category == category)
            for category in sorted({item.detected_category for item in reports if item.detected_category})
        },
        "recent_reports": [
            {
                "id": item.id,
                "status": item.status,
                "priority_level": item.priority_level,
                "detected_category": item.detected_category,
                "created_at": item.created_at.isoformat() if item.created_at else None,
            }
            for item in sorted(reports, key=lambda r: r.created_at or datetime.min, reverse=True)[:10]
        ],
    }
