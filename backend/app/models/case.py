"""Incident Case ORM models for structured security incident tracking."""

import uuid
from typing import TYPE_CHECKING, Any
from sqlalchemy import Float, Index, String, Text, Uuid, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.playbook import PlaybookAction
    from app.models.audit import AuditLog


class IncidentCase(Base, TimestampMixin):
    """Structured incident case aggregating correlated events and AI investigations."""

    __tablename__ = "incident_cases"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Status: NEW, CORRELATING, INVESTIGATING, PENDING_APPROVAL, RESOLVED, CLOSED, FALSE_POSITIVE
    status: Mapped[str] = mapped_column(
        String(50),
        default="NEW",
        nullable=False,
        index=True,
    )

    # Severity: LOW, MEDIUM, HIGH, CRITICAL
    severity: Mapped[str] = mapped_column(
        String(20),
        default="MEDIUM",
        nullable=False,
        index=True,
    )

    # Composite 4-Factor Risk Score: R in [0, 100]
    risk_score: Mapped[float] = mapped_column(
        Float,
        default=0.0,
        nullable=False,
        index=True,
    )

    # Detailed numeric and qualitative factor breakdown
    # e.g., {"likelihood": 85, "criticality": 90, "impact": 70, "confidence": 95}
    risk_breakdown: Mapped[dict[str, Any]] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )

    # Correlated entity pointers: host_ids, users, source IPs
    entities: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    # Associated MITRE ATT&CK techniques (e.g. ["T1059.001", "T1078"])
    mitre_techniques: Mapped[list[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    # AI synthesized forensic summary (grounded in policies and citing event_ids)
    ai_summary: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Chronological forensic timeline reconstructed across events
    timeline_nodes: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    # Pointers to raw OpenSearch telemetry records
    raw_event_ids: Mapped[list[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )

    # Relationships
    playbook_actions: Mapped[list["PlaybookAction"]] = relationship(
        "PlaybookAction",
        back_populates="case",
        cascade="all, delete-orphan",
        order_by="PlaybookAction.created_at",
        lazy="selectin",
    )

    audit_logs: Mapped[list["AuditLog"]] = relationship(
        "AuditLog",
        back_populates="case",
        order_by="AuditLog.timestamp",
        lazy="selectin",
    )

    __table_args__ = (
        Index("idx_incident_cases_risk_score_desc", risk_score.desc()),
        Index("idx_incident_cases_status_created", status, "created_at"),
    )
