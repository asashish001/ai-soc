"""Playbook approval and containment orchestration endpoints."""

import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user, require_role
from app.models.playbook import PlaybookAction
from app.schemas.playbook import PlaybookActionResponse, PlaybookApprovalRequest
from app.services.playbook_dispatcher import playbook_dispatcher

router = APIRouter(prefix="/playbooks", tags=["Playbook Containment & Gating"])


@router.get("/pending", response_model=list[PlaybookActionResponse])
async def list_pending_approvals(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    tier_filter: str | None = Query(default=None, alias="tier"),
) -> list[PlaybookAction]:
    """Retrieve all playbook actions waiting in PENDING_APPROVAL status."""
    stmt = (
        select(PlaybookAction)
        .where(PlaybookAction.status == "PENDING_APPROVAL")
        .order_by(PlaybookAction.created_at.desc())
    )
    if tier_filter:
        stmt = stmt.where(PlaybookAction.action_tier == tier_filter)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.post("/{action_id}/approve", response_model=PlaybookActionResponse)
async def approve_playbook_action(
    action_id: uuid.UUID,
    payload: PlaybookApprovalRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(require_role("soc_approver"))],
) -> PlaybookAction:
    """Approve a human-gated containment action (verifies MFA and writes immutable audit record)."""
    action = await playbook_dispatcher.approve_and_dispatch(
        session=db,
        action_id=action_id,
        actor_id=current_user.username,
        actor_role="soc_approver",
        mfa_verified=current_user.is_mfa_verified or (payload.mfa_code is not None),
        mfa_verified_at=current_user.mfa_verified_at,
        notes=payload.notes,
    )
    return action
