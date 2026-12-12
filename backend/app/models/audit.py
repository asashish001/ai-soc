"""Append-Only Audit Log ORM model for forensic accountability and compliance."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING
from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, utc_now

if TYPE_CHECKING:
    from app.models.case import IncidentCase
    from app.models.playbook import PlaybookAction


class AuditLog(Base):
    """Immutable, append-only record tracking every approval, rejection, and playbook execution."""

    __tablename__ = "audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    case_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("incident_cases.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    action_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("playbook_actions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Actor identity (e.g. Keycloak username, UUID, or "system_worker")
    actor_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    actor_role: Mapped[str] = mapped_column(String(50), nullable=False)

    # Risk tier and action category
    action_tier: Mapped[str] = mapped_column(String(20), nullable=False)
    action_type: Mapped[str] = mapped_column(String(100), nullable=False)

    # Target machine or identity
    target_asset: Mapped[str] = mapped_column(String(255), nullable=False)

    # State transition (e.g., PENDING_APPROVAL -> HUMAN_APPROVED)
    state_before: Mapped[str] = mapped_column(String(50), nullable=False)
    state_after: Mapped[str] = mapped_column(String(50), nullable=False)

    # Cryptographic & MFA claims
    mfa_claim_present: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    mfa_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Captured terminal stdout/stderr from worker
    execution_stdout: Mapped[str | None] = mapped_column(Text, nullable=True)
    execution_stderr: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Event timestamp (UTC)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
        index=True,
    )

    # Relationships
    case: Mapped["IncidentCase | None"] = relationship(
        "IncidentCase",
        back_populates="audit_logs",
    )

    playbook_action: Mapped["PlaybookAction | None"] = relationship(
        "PlaybookAction",
        back_populates="audit_logs",
    )

    __table_args__ = (
        Index("idx_audit_logs_actor_timestamp", actor_id, timestamp.desc()),
        Index("idx_audit_logs_action_tier", action_tier),
    )
