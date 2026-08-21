from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.auth.security import get_current_user, require_role
from app.db.database import get_db
from app.models.user import User
from app.schemas.report import (
    AnalyticsSummary,
    AssignUpdate,
    EtaUpdate,
    ReportCreate,
    ReportEventResponse,
    ReportListResponse,
    ReportResponse,
    ReportTrackResponse,
    ReportUpdate,
)
from app.services.report_service import (
    ReportValidationError,
    accept_report,
    assign_report,
    build_analytics_summary,
    complete_report,
    create_report,
    get_report,
    get_report_events,
    list_reports,
    list_reports_by_ids,
    set_eta,
    update_report,
)

router = APIRouter(prefix="/reports", tags=["reports"])


@router.post("", response_model=ReportResponse, status_code=status.HTTP_201_CREATED)
def submit_report(
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    notes: str | None = Form(None),
    context_school: bool = Form(False),
    context_hospital: bool = Form(False),
    context_market: bool = Form(False),
    context_crowded: bool = Form(False),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("citizen")),
):
    """Citizen report submission. Authentication is optional so the existing
    public reporting flow remains compatible; logged-in citizens are linked
    to their reports." Intentionally anonymous/unauthenticated,
    per the product spec. merged_report_count is NOT accepted here -- it is
    always computed server-side by create_report()."""
    report_data = ReportCreate(
        latitude=latitude,
        longitude=longitude,
        notes=notes,
        context_school=context_school,
        context_hospital=context_hospital,
        context_market=context_market,
        context_crowded=context_crowded,
    )
    try:
        report = create_report(db, file, report_data, current_user)
    except ReportValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    return report


@router.get("/track", response_model=list[ReportTrackResponse])
def track_my_reports(
    ids: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("citizen")),
):
    """Public endpoint for the anonymous citizen 'Report History' page.
    The frontend keeps the ids of reports it has submitted in localStorage
    and passes them here (?ids=1,2,3) -- this returns only non-sensitive
    status fields for exactly those reports, nothing system-wide."""
    try:
        report_ids = [int(x) for x in ids.split(",") if x.strip()]
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="ids must be a comma-separated list of integers")
    return list_reports_by_ids(
    db,
    report_ids,
    current_user.id,
    )


@router.get("", response_model=ReportListResponse)
def list_all_reports(
    skip: int = 0,
    limit: int = 100,
    status_filter: Optional[str] = None,
    mine: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("cleaner", "admin")),
):
    assigned_to = current_user.id if mine else None
    items, total = list_reports(db, skip=skip, limit=limit, status_filter=status_filter, assigned_to_user_id=assigned_to)
    return {"items": items, "total": total}


@router.get("/{report_id}", response_model=ReportResponse)
def get_report_detail(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("cleaner", "admin")),
):
    report = get_report(db, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    return report


@router.get("/{report_id}/events", response_model=list[ReportEventResponse])
def get_report_event_history(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("cleaner", "admin")),
):
    report = get_report(db, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    return get_report_events(db, report_id)


@router.patch("/{report_id}", response_model=ReportResponse)
def update_report_detail(
    report_id: int,
    payload: ReportUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("cleaner", "admin")),
):
    report = get_report(db, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    return update_report(db, report, payload, current_user)


@router.post("/{report_id}/accept", response_model=ReportResponse)
def accept_report_endpoint(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("cleaner", "admin")),
):
    report = get_report(db, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    if report.status == "resolved":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Report is already resolved")
    return accept_report(db, report, current_user)


@router.post("/{report_id}/assign", response_model=ReportResponse)
def assign_report_endpoint(
    report_id: int,
    payload: AssignUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    report = get_report(db, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    assignee = db.query(User).filter(User.id == payload.assigned_to_user_id).first()
    if not assignee:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignee user not found")
    return assign_report(db, report, assignee, current_user)


@router.post("/{report_id}/eta", response_model=ReportResponse)
def set_eta_endpoint(
    report_id: int,
    payload: EtaUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("cleaner", "admin")),
):
    report = get_report(db, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    return set_eta(db, report, payload.eta_text, current_user)


@router.post("/{report_id}/complete", response_model=ReportResponse)
def complete_report_endpoint(
    report_id: int,
    notes: str | None = Form(None),
    photo: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("cleaner", "admin")),
):
    report = get_report(db, report_id)
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
    try:
        return complete_report(db, report, current_user, notes=notes, completion_photo=photo)
    except ReportValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc


@router.get("/analytics/summary", response_model=AnalyticsSummary)
def analytics_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role("admin")),
):
    return build_analytics_summary(db)
