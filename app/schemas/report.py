from typing import Optional, List

from datetime import datetime
from pydantic import BaseModel, Field


class ReportCreate(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    notes: Optional[str] = None
    context_school: bool = False
    context_hospital: bool = False
    context_market: bool = False
    context_crowded: bool = False
    # NOTE: no merged_report_count field here -- it is always computed
    # server-side from real duplicate detection (see report_service.py),
    # never trusted from the client.


class ReportUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None
    assigned_to_user_id: Optional[int] = None


class EtaUpdate(BaseModel):
    eta_text: str = Field(..., min_length=1, max_length=200)


class AssignUpdate(BaseModel):
    assigned_to_user_id: int


class ReportEventResponse(BaseModel):
    id: int
    event_type: str
    actor_id: Optional[int] = None
    details: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ReportResponse(BaseModel):
    id: int
    image_path: str
    status: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    address: Optional[str] = None
    detected_category: Optional[str] = None
    cleanup_load: Optional[str] = None
    priority_percentage: Optional[float] = None
    priority_level: Optional[str] = None
    confidence_summary: Optional[float] = None
    notes: Optional[str] = None

    context_school: bool = False
    context_hospital: bool = False
    context_market: bool = False
    context_crowded: bool = False
    merged_report_count: int = 1

    eta_text: Optional[str] = None
    accepted_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    closing_image_path: Optional[str] = None

    duplicate_of_id: Optional[int] = None
    assigned_to_user_id: Optional[int] = None
    created_by_user_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ReportTrackResponse(BaseModel):
    """Minimal, public-safe view used by the citizen 'track my reports'
    endpoint -- deliberately excludes anything sensitive."""

    id: int
    image_path: str
    status: str
    detected_category: Optional[str] = None
    priority_level: Optional[str] = None
    address: Optional[str] = None
    eta_text: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ReportListResponse(BaseModel):
    items: List[ReportResponse]
    total: int


class AnalyticsSummary(BaseModel):
    total_reports: int
    pending_reports: int
    resolved_reports: int
    high_priority_reports: int
    avg_priority_percentage: float
    by_status: dict
    by_priority_level: dict
    by_category: dict
    recent_reports: List[dict]
