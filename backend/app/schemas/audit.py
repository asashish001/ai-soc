"""Pydantic v2 schemas for Audit Log entries."""

import uuid
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class AuditLogResponse(BaseModel):
    """API response model for an immutable audit ledger entry."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID | None = None
    action_id: uuid.UUID | None = None
    actor_id: str
    actor_role: str
    action_tier: str
    action_type: str
    target_asset: str
    state_before: str
    state_after: str
    mfa_claim_present: bool
    mfa_verified_at: datetime | None = None
    execution_stdout: str | None = None
    execution_stderr: str | None = None
    timestamp: datetime
