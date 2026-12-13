"""Incident management and telemetry ingestion endpoints."""

import uuid
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import AuthenticatedUser, get_current_user, require_role
from app.core.exceptions import IncidentNotFoundError
from app.models.case import IncidentCase
from app.schemas.case import IncidentCaseResponse
from app.schemas.investigation import AIInvestigationResult
from app.schemas.telemetry import NormalizedEvent
from app.services.correlation_service import correlation_service
from app.services.rag_investigator import rag_investigator

router = APIRouter(prefix="/incidents", tags=["Incidents & Investigations"])


@router.get("", response_model=list[IncidentCaseResponse])
async def list_incident_cases(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    status_filter: str | None = Query(default=None, alias="status"),
    severity_filter: str | None = Query(default=None, alias="severity"),
    limit: int = Query(default=50, ge=1, le=100),
) -> list[IncidentCase]:
    """Retrieve all correlated incident cases, ordered by risk score descending."""
    stmt = (
        select(IncidentCase)
        .options(selectinload(IncidentCase.playbook_actions))
        .order_by(IncidentCase.risk_score.desc(), IncidentCase.created_at.desc())
        .limit(limit)
    )
    if status_filter:
        stmt = stmt.where(IncidentCase.status == status_filter)
    if severity_filter:
        stmt = stmt.where(IncidentCase.severity == severity_filter)

    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/{case_id}", response_model=IncidentCaseResponse)
async def get_incident_case(
    case_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> IncidentCase:
    """Retrieve full details of an incident case, including timeline nodes and playbooks."""
    stmt = (
        select(IncidentCase)
        .options(selectinload(IncidentCase.playbook_actions))
        .where(IncidentCase.id == case_id)
    )
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()

    if not case:
        raise IncidentNotFoundError(case_id=str(case_id))

    return case


@router.post("/ingest", response_model=IncidentCaseResponse, status_code=status.HTTP_201_CREATED)
async def ingest_telemetry_event(
    event: NormalizedEvent,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> IncidentCase:
    """Ingest a normalized telemetry event from Wazuh/Suricata, correlate, and compute risk score."""
    case = await correlation_service.ingest_and_correlate(session=db, event=event)
    return case


@router.post("/{case_id}/investigate", response_model=AIInvestigationResult)
async def run_ai_investigation(
    case_id: uuid.UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[AuthenticatedUser, Depends(require_role("soc_analyst"))],
) -> AIInvestigationResult:
    """Trigger an evidence-grounded local AI investigation over local policies with citation enforcement."""
    stmt = select(IncidentCase).where(IncidentCase.id == case_id)
    result = await db.execute(stmt)
    case = result.scalar_one_or_none()

    if not case:
        raise IncidentNotFoundError(case_id=str(case_id))

    # Reconstruct event objects from stored timeline nodes (or fallback to raw_event_ids)
    timeline_by_id = {
        node.get("event_id"): node
        for node in (case.timeline_nodes or [])
        if isinstance(node, dict) and node.get("event_id")
    }
    host_entity = next((e["value"] for e in case.entities if e.get("type") == "host_id"), None)
    user_entity = next((e["value"] for e in case.entities if e.get("type") == "user"), None)

    reconstructed_events = []
    for ev_id in case.raw_event_ids:
        node = timeline_by_id.get(ev_id, {})
        reconstructed_events.append(
            NormalizedEvent(
                raw_log_id=ev_id,
                timestamp=node.get("timestamp") or case.created_at,
                source_type=node.get("source") or "wazuh",
                event_type="suspicious_activity",
                severity=int(case.risk_score / 10.0) or 5,
                host_id=host_entity or (case.entities[0]["value"] if case.entities else "endpoint-01"),
                user=user_entity,
                mitre_technique_id=node.get("mitre_technique_id"),
                description=node.get("action_summary") or case.title,
            )
        )

    # Run air-gapped local RAG investigation
    investigation = await rag_investigator.investigate_incident(
        case_id=str(case_id),
        events=reconstructed_events,
        strict_validation=True,
    )

    # Persist AI forensic summary to PostgreSQL
    case.ai_summary = investigation.summary
    case.timeline_nodes = [node.model_dump(mode="json") for node in investigation.timeline]
    case.mitre_techniques = investigation.mitre_techniques

    stmt_with_actions = (
        select(IncidentCase)
        .options(selectinload(IncidentCase.playbook_actions))
        .where(IncidentCase.id == case_id)
    )
    refreshed = (await db.execute(stmt_with_actions)).scalar_one()
    has_pending = any(a.status == "PENDING_APPROVAL" for a in refreshed.playbook_actions)
    case.status = "PENDING_APPROVAL" if has_pending else "INVESTIGATING"

    await db.commit()
    return investigation
