"""Pydantic v2 schemas for Incident Cases and case state manipulation."""

import uuid
from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.playbook import PlaybookActionResponse


class IncidentCaseBase(BaseModel):
    """Base fields for an incident case."""

    model_config = ConfigDict(extra="ignore")

    title: str = Field(..., description="Short incident title summarizing attack vector")
    description: str | None = Field(default=None, description="Detailed contextual summary")
    severity: str = Field(default="MEDIUM", description="LOW, MEDIUM, HIGH, CRITICAL")


class IncidentCaseCreate(IncidentCaseBase):
    """Payload to create a new incident case directly."""

    raw_event_ids: list[str] = Field(default_factory=list)
    entities: list[dict[str, Any]] = Field(default_factory=list)


class IncidentCaseResponse(IncidentCaseBase):
    """API response model for an incident case, including risk scores and timeline nodes."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: str
    risk_score: float
    risk_breakdown: dict[str, Any]
    entities: list[dict[str, Any]]
    mitre_techniques: list[str]
    ai_summary: str | None = None
    timeline_nodes: list[dict[str, Any]]
    raw_event_ids: list[str]
    created_at: datetime
    updated_at: datetime
    playbook_actions: list[PlaybookActionResponse] = Field(default_factory=list)
