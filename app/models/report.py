from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Float, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.db.database import Base


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    image_path = Column(String, nullable=False)  # stored as a URL-relative path, e.g. /uploads/xxx.jpg
    status = Column(String, nullable=False, default="pending")
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    address = Column(String, nullable=True)
    detected_category = Column(String, nullable=True)
    cleanup_load = Column(String, nullable=True)
    priority_percentage = Column(Float, nullable=True)
    priority_level = Column(String, nullable=True)
    confidence_summary = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)

    # Context flags actually submitted by the citizen (persisted so the UI
    # can show *why* a report scored the way it did, not just the score).
    context_school = Column(Boolean, nullable=False, default=False)
    context_hospital = Column(Boolean, nullable=False, default=False)
    context_market = Column(Boolean, nullable=False, default=False)
    context_crowded = Column(Boolean, nullable=False, default=False)

    # Server-computed duplicate merge count -- never trust a client-supplied
    # value for this (see services/report_service.find_duplicate_reports).
    merged_report_count = Column(Integer, nullable=False, default=1)

    # Cleaner workflow
    eta_text = Column(String, nullable=True)
    accepted_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    closing_image_path = Column(String, nullable=True)

    duplicate_of_id = Column(Integer, ForeignKey("reports.id"), nullable=True)
    assigned_to_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    duplicate_of = relationship("Report", remote_side=[id], back_populates="duplicates")
    duplicates = relationship("Report", back_populates="duplicate_of")
    assignee = relationship("User", foreign_keys=[assigned_to_user_id], passive_deletes=True)
    creator = relationship("User", foreign_keys=[created_by_user_id], passive_deletes=True)


class ReportEvent(Base):
    __tablename__ = "report_events"

    id = Column(Integer, primary_key=True, index=True)
    report_id = Column(Integer, ForeignKey("reports.id"), nullable=False)
    event_type = Column(String, nullable=False)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
