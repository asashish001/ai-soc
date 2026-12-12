"""Pydantic v2 schemas for Playbook Actions and human sign-off requests."""

import uuid
from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field


class PlaybookActionBase(BaseModel):
    """Base fields for a playbook containment or enrichment action."""

    model_config = ConfigDict(extra="ignore")

    action_name: str = Field(..., description="Action identifier (e.g. isolate_host, block_ip, misp_enrichment)")
    description: str = Field(..., description="Human explanation of what the action does")
    action_tier: Literal["LOW", "MEDIUM", "HIGH", "VERY_HIGH"] = Field(..., description="Safety and risk tier")
    target_asset: str = Field(..., description="Target host, IP address, or user account")
    parameters: dict[str, Any] = Field(default_factory=dict, description="Execution parameters")


class PlaybookActionCreate(PlaybookActionBase):
    """Payload to create a new drafted or auto-executing action."""
    pass


class PlaybookApprovalRequest(BaseModel):
    """Payload sent by analyst to sign off on a PENDING_APPROVAL action."""

    model_config = ConfigDict(extra="forbid")

    notes: str | None = Field(default=None, description="Optional rationale or justification note")
    mfa_code: str | None = Field(default=None, description="Step-up TOTP code if not provided via Bearer JWT")


class PlaybookActionResponse(PlaybookActionBase):
    """API response model for PlaybookAction entity."""

    id: uuid.UUID
    case_id: uuid.UUID
    status: str
    approver_id: str | None = None
    approval_signature: str | None = None
    mfa_verified_at: datetime | None = None
    executed_at: datetime | None = None
    execution_stdout: str | None = None
    execution_stderr: str | None = None
    created_at: datetime
    updated_at: datetime
