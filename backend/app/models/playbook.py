"""Playbook Action ORM model supporting 4-tier risk classification and human sign-off."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any
from sqlalchemy import DateTime, ForeignKey, Index, String, Text, Uuid, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.case import IncidentCase
    from app.models.audit import AuditLog


class PlaybookAction(Base, TimestampMixin):
    """Specific response action generated for an incident case, subject to tiered human-gating."""

    __tablename__ = "playbook_actions"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    case_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("incident_cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Unique action identifier (e.g., "isolate_host", "block_ip", "misp_enrichment")
    action_name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)

    # Risk Tier: LOW (Auto), MEDIUM (Human), HIGH (Human), VERY_HIGH (Human + Step-Up MFA)
    action_tier: Mapped[str] = mapped_column(
        String(20),
        default="LOW",
        nullable=False,
        index=True,
    )

    # Asset or entity to act upon (e.g., "dc-01.corp.local", "192.168.1.50", "jdoe@corp.local")
    target_asset: Mapped[str] = mapped_column(String(255), nullable=False)

    # Parameters required for worker execution (JSONB payload)
    parameters: Mapped[dict[str, Any]] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )

    # Status: DRAFTED, PENDING_APPROVAL, AUTO_APPROVED, HUMAN_APPROVED, REJECTED, EXECUTING, EXECUTED, FAILED, ROLLED_BACK
    status: Mapped[str] = mapped_column(
        String(50),
        default="DRAFTED",
        nullable=False,
        index=True,
    )

    # Human sign-off metadata
    approver_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    approval_signature: Mapped[str | None] = mapped_column(Text, nullable=True)
    mfa_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Worker execution output and error logs
    executed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    execution_stdout: Mapped[str | None] = mapped_column(Text, nullable=True)
    execution_stderr: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    case: Mapped["IncidentCase"] = relationship(
        "IncidentCase",
        back_populates="playbook_actions",
    )

    audit_logs: Mapped[list["AuditLog"]] = relationship(
        "AuditLog",
        back_populates="playbook_action",
    )

    __table_args__ = (
        Index("idx_playbook_actions_tier_status", action_tier, status),
    )
