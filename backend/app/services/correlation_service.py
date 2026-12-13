"""Alert correlation service implementing sliding-window grouping and incident synthesis."""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.case import IncidentCase
from app.models.playbook import PlaybookAction
from app.models.audit import AuditLog
from app.schemas.telemetry import NormalizedEvent
from app.services.risk_engine import risk_engine


class CorrelationService:
    """Correlates high-velocity security events into actionable, clustered incident cases."""

    def __init__(self, sliding_window_minutes: int = 30) -> None:
        self.sliding_window_minutes = sliding_window_minutes

    def _extract_entities(self, event: NormalizedEvent) -> list[dict[str, Any]]:
        """Extract entity identifiers from event for indexing and correlation."""
        entities = []
        if event.host_id:
            entities.append({"type": "host_id", "value": event.host_id})
        if event.user:
            entities.append({"type": "user", "value": event.user})
        if event.src_ip:
            entities.append({"type": "src_ip", "value": event.src_ip})
        if event.dest_ip:
            entities.append({"type": "dest_ip", "value": event.dest_ip})
        return entities

    def _generate_playbook_drafts(
        self,
        case_id: uuid.UUID,
        events: list[NormalizedEvent],
        primary_host: str,
        primary_user: str | None,
        primary_ip: str | None,
    ) -> list[PlaybookAction]:
        """Generate tiered playbook actions based on attack patterns detected."""
        actions: list[PlaybookAction] = []
        has_network = any(e.src_ip for e in events)
        has_malicious_cmd = any("powershell" in e.description.lower() or "mimikatz" in e.description.lower() for e in events)

        # 1. Tier LOW: Automated Threat Intel Enrichment
        if primary_ip:
            actions.append(
                PlaybookAction(
                    case_id=case_id,
                    action_name="misp_ioc_enrichment",
                    description=f"Query MISP threat intelligence database for indicator: {primary_ip}",
                    action_tier="LOW",
                    target_asset=primary_ip,
                    parameters={"ioc_type": "ip", "ioc_value": primary_ip},
                    status="AUTO_APPROVED",
                )
            )

        # 2. Tier MEDIUM: Perimeter Firewall Block
        if primary_ip and not primary_ip.startswith(("10.", "192.168.", "172.16.", "127.")):
            actions.append(
                PlaybookAction(
                    case_id=case_id,
                    action_name="block_firewall_ip",
                    description=f"Block external suspicious IP address {primary_ip} on perimeter firewall",
                    action_tier="MEDIUM",
                    target_asset=primary_ip,
                    parameters={"firewall_zone": "WAN", "ip": primary_ip, "duration_hours": 24},
                    status="PENDING_APPROVAL",
                )
            )

        # 3. Tier HIGH: Identity & Session Revocation
        if primary_user and primary_user.lower() not in ("system", "local service", "network service"):
            actions.append(
                PlaybookAction(
                    case_id=case_id,
                    action_name="disable_user_account",
                    description=f"Revoke all active M365/AD sessions and temporarily disable account: {primary_user}",
                    action_tier="HIGH",
                    target_asset=primary_user,
                    parameters={"username": primary_user, "reason": "Suspected credential compromise"},
                    status="PENDING_APPROVAL",
                )
            )

        # 4. Tier VERY_HIGH: Host Isolation
        if has_malicious_cmd or any(e.severity >= 8 for e in events):
            actions.append(
                PlaybookAction(
                    case_id=case_id,
                    action_name="isolate_endpoint",
                    description=f"Sever network access for endpoint {primary_host} via Wazuh active response",
                    action_tier="VERY_HIGH",
                    target_asset=primary_host,
                    parameters={"agent_host": primary_host, "allow_soc_ip": "10.0.1.5"},
                    status="PENDING_APPROVAL",
                )
            )

        return actions

    async def ingest_and_correlate(
        self,
        session: AsyncSession,
        event: NormalizedEvent,
    ) -> IncidentCase:
        """Ingest a normalized event, find or create correlated case, and update risk scoring."""
        cutoff_time = datetime.now(timezone.utc) - timedelta(minutes=self.sliding_window_minutes)

        # Query recent open/investigating cases to find entity matches
        stmt = (
            select(IncidentCase)
            .options(selectinload(IncidentCase.playbook_actions))
            .where(
                IncidentCase.status.in_(["NEW", "CORRELATING", "INVESTIGATING", "PENDING_APPROVAL"]),
                IncidentCase.updated_at >= cutoff_time,
            )
            .order_by(IncidentCase.updated_at.desc())
        )
        result = await session.execute(stmt)
        recent_cases = result.scalars().all()

        matching_case: IncidentCase | None = None
        event_entities = self._extract_entities(event)
        event_values = {e["value"] for e in event_entities}

        for case in recent_cases:
            case_values = {e["value"] for e in case.entities if "value" in e}
            # Entity match on host_id, user, or IP
            if event_values.intersection(case_values):
                matching_case = case
                break

        if matching_case:
            # Append event to existing case
            if event.raw_log_id not in matching_case.raw_event_ids:
                matching_case.raw_event_ids = list(matching_case.raw_event_ids) + [event.raw_log_id]

            if event.mitre_technique_id and event.mitre_technique_id not in matching_case.mitre_techniques:
                matching_case.mitre_techniques = list(matching_case.mitre_techniques) + [event.mitre_technique_id]

            # Merge any new entities
            existing_values = {e["value"] for e in matching_case.entities if "value" in e}
            new_entities = [e for e in event_entities if e["value"] not in existing_values]
            if new_entities:
                matching_case.entities = list(matching_case.entities) + new_entities

            # Append timeline node if not already recorded
            existing_node_ids = {
                n.get("event_id") for n in matching_case.timeline_nodes if isinstance(n, dict)
            }
            if event.raw_log_id not in existing_node_ids:
                matching_case.timeline_nodes = list(matching_case.timeline_nodes) + [
                    {
                        "event_id": event.raw_log_id,
                        "timestamp": event.timestamp.isoformat(),
                        "source": event.source_type,
                        "mitre_technique_id": event.mitre_technique_id,
                        "action_summary": event.description,
                        "event_type": event.event_type,
                        "severity": event.severity,
                    }
                ]

            # Reconstruct correlated event bundle for multi-source risk scoring
            bundle_events = [
                NormalizedEvent(
                    raw_log_id=str(n.get("event_id", event.raw_log_id)),
                    timestamp=n.get("timestamp") or event.timestamp,
                    source_type=str(n.get("source", event.source_type)),
                    event_type=str(n.get("event_type", event.event_type)),
                    severity=int(n.get("severity", event.severity)),
                    host_id=event.host_id,
                    user=event.user,
                    src_ip=event.src_ip,
                    mitre_technique_id=n.get("mitre_technique_id"),
                    description=str(n.get("action_summary", event.description)),
                )
                for n in matching_case.timeline_nodes
                if isinstance(n, dict)
            ] or [event]

            risk_result = risk_engine.evaluate_incident_risk(
                events=bundle_events,
                primary_host_id=event.host_id,
                primary_ip=event.src_ip,
            )
            matching_case.risk_score = risk_result.composite_score
            matching_case.severity = risk_result.severity_tier
            matching_case.risk_breakdown = risk_result.breakdown.model_dump()
            matching_case.updated_at = datetime.now(timezone.utc)

            # Draft any newly triggered playbooks not already present on the case
            existing_action_names = {a.action_name for a in matching_case.playbook_actions}
            new_actions = self._generate_playbook_drafts(
                case_id=matching_case.id,
                events=bundle_events,
                primary_host=event.host_id,
                primary_user=event.user,
                primary_ip=event.src_ip,
            )
            for act in new_actions:
                if act.action_name not in existing_action_names:
                    session.add(act)
                    if act.status == "AUTO_APPROVED":
                        session.add(
                            AuditLog(
                                case_id=matching_case.id,
                                action_id=act.id,
                                actor_id="system_worker",
                                actor_role="system",
                                action_tier=act.action_tier,
                                action_type="AUTO_APPROVE",
                                target_asset=act.target_asset,
                                state_before="DRAFTED",
                                state_after="AUTO_APPROVED",
                                mfa_claim_present=False,
                            )
                        )

            await session.commit()
            await session.refresh(matching_case, ["playbook_actions"])
            return matching_case

        # Otherwise, create a new IncidentCase
        risk_result = risk_engine.evaluate_incident_risk(
            events=[event],
            primary_host_id=event.host_id,
            primary_ip=event.src_ip,
        )

        new_case = IncidentCase(
            title=f"Security Alert on {event.host_id}: {event.description[:80]}",
            description=f"Automated incident opened from {event.source_type} alert ({event.rule_id or 'Rule'}).",
            status="NEW",
            severity=risk_result.severity_tier,
            risk_score=risk_result.composite_score,
            risk_breakdown=risk_result.breakdown.model_dump(),
            entities=event_entities,
            mitre_techniques=[event.mitre_technique_id] if event.mitre_technique_id else [],
            raw_event_ids=[event.raw_log_id],
            timeline_nodes=[
                {
                    "event_id": event.raw_log_id,
                    "timestamp": event.timestamp.isoformat(),
                    "source": event.source_type,
                    "mitre_technique_id": event.mitre_technique_id,
                    "action_summary": event.description,
                    "event_type": event.event_type,
                    "severity": event.severity,
                }
            ],
        )

        session.add(new_case)
        await session.flush()  # Flush to generate new_case.id

        # Generate tiered playbook actions
        actions = self._generate_playbook_drafts(
            case_id=new_case.id,
            events=[event],
            primary_host=event.host_id,
            primary_user=event.user,
            primary_ip=event.src_ip,
        )
        for act in actions:
            session.add(act)
            if act.status == "AUTO_APPROVED":
                # Immediately write immutable audit record for auto-approved LOW tier action
                audit = AuditLog(
                    case_id=new_case.id,
                    action_id=act.id,
                    actor_id="system_worker",
                    actor_role="system",
                    action_tier=act.action_tier,
                    action_type="AUTO_APPROVE",
                    target_asset=act.target_asset,
                    state_before="DRAFTED",
                    state_after="AUTO_APPROVED",
                    mfa_claim_present=False,
                )
                session.add(audit)

        await session.commit()
        await session.refresh(new_case, ["playbook_actions"])
        return new_case


correlation_service = CorrelationService()
