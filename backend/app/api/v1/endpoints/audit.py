"""Audit log querying endpoints for compliance and post-incident verification."""

import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user, require_role
from app.models.audit import AuditLog
from app.schemas.audit import AuditLogResponse

router = APIRouter(prefix="/audit", tags=["Compliance & Audit Ledger"])


@router.get("/logs", response_model=list[AuditLogResponse])
async def list_audit_logs(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(require_role("soc_analyst"))],
    case_id: uuid.UUID | None = Query(default=None),
    actor_id: str | None = Query(default=None),
    tier: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[AuditLog]:
    """Retrieve immutable audit ledger records for compliance and forensic reviews."""
    stmt = select(AuditLog).order_by(AuditLog.timestamp.desc()).limit(limit)

    if case_id:
        stmt = stmt.where(AuditLog.case_id == case_id)
    if actor_id:
        stmt = stmt.where(AuditLog.actor_id == actor_id)
    if tier:
        stmt = stmt.where(AuditLog.action_tier == tier)

    result = await db.execute(stmt)
    return list(result.scalars().all())
