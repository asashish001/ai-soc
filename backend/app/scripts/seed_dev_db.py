"""Clean and seed the development database with realistic correlated incidents."""

import asyncio
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from sqlalchemy import delete, select
from sqlalchemy.orm import selectinload

from app.core.database import AsyncSessionLocal, engine
from app.models.audit import AuditLog
from app.models.base import Base
from app.models.case import IncidentCase
from app.models.playbook import PlaybookAction
from app.schemas.telemetry import NormalizedEvent
from app.services.correlation_service import correlation_service
from app.services.rag_investigator import rag_investigator


async def seed_database() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    now = datetime.now(timezone.utc)

    case_1_events = [
        NormalizedEvent(
            raw_log_id="evt-sysmon-901",
            timestamp=now - timedelta(minutes=25),
            source_type="suricata",
            event_type="logon_failure",
            severity=6,
            host_id="dc-01.corp.local",
            user="jdoe@corp.local",
            src_ip="198.51.100.42",
            dest_ip="10.0.1.10",
            dest_port=3389,
            rule_id="ET SCAN Potential RDP Password Spray",
            mitre_technique_id="T1110.003",
            description="High-frequency RDP failed login attempts detected against dc-01.corp.local",
        ),
        NormalizedEvent(
            raw_log_id="evt-wazuh-902",
            timestamp=now - timedelta(minutes=18),
            source_type="wazuh",
            event_type="process_creation",
            severity=8,
            host_id="dc-01.corp.local",
            user="jdoe@corp.local",
            src_ip="198.51.100.42",
            rule_id="Wazuh-Sysmon-Rule-0042",
            mitre_technique_id="T1059.001",
            description="PowerShell executed with -EncodedCommand JABjAGwAaQBlAG4AdAA...",
        ),
        NormalizedEvent(
            raw_log_id="evt-sysmon-903",
            timestamp=now - timedelta(minutes=10),
            source_type="wazuh",
            event_type="credential_dumping",
            severity=10,
            host_id="dc-01.corp.local",
            user="jdoe@corp.local",
            src_ip="198.51.100.42",
            rule_id="Sysmon-Event-10-LSASS-Access",
            mitre_technique_id="T1003.001",
            description="Unauthorized process opened handle with PROCESS_ALL_ACCESS to lsass.exe",
        ),
        NormalizedEvent(
            raw_log_id="evt-suricata-904",
            timestamp=now - timedelta(minutes=4),
            source_type="suricata",
            event_type="c2_communication",
            severity=9,
            host_id="dc-01.corp.local",
            user="jdoe@corp.local",
            src_ip="198.51.100.42",
            dest_ip="10.0.1.10",
            dest_port=443,
            rule_id="ET MALWARE Cobalt Strike Beacon Observed",
            mitre_technique_id="T1071.001",
            description="Cobalt Strike HTTPS C2 malleable profile signature matched outbound traffic",
        ),
    ]

    case_2_events = [
        NormalizedEvent(
            raw_log_id="evt-db-001",
            timestamp=now - timedelta(minutes=15),
            source_type="wazuh",
            event_type="process_creation",
            severity=8,
            host_id="db-prod-01.corp.local",
            user="dbadmin@corp.local",
            src_ip="10.0.2.15",
            rule_id="Wazuh-Rule-9012",
            mitre_technique_id="T1059.003",
            description="Interactive cmd.exe shell spawned by postgres.exe service process",
        ),
    ]

    async with AsyncSessionLocal() as session:
        await session.execute(delete(AuditLog))
        await session.execute(delete(PlaybookAction))
        await session.execute(delete(IncidentCase))
        await session.commit()

        for batch_title, events in [
            ("Multi-Stage Credential Harvesting & C2 Beaconing on dc-01.corp.local", case_1_events),
            ("Suspicious Interactive Shell Spawned by PostgreSQL on db-prod-01.corp.local", case_2_events),
        ]:
            case = None
            for ev in events:
                case = await correlation_service.ingest_and_correlate(session=session, event=ev)

            assert case is not None
            investigation = await rag_investigator.investigate_incident(
                case_id=str(case.id),
                events=events,
                strict_validation=True,
            )
            case.title = batch_title
            case.ai_summary = investigation.summary
            case.timeline_nodes = [node.model_dump(mode="json") for node in investigation.timeline]
            case.mitre_techniques = investigation.mitre_techniques
            has_pending = any(a.status == "PENDING_APPROVAL" for a in case.playbook_actions)
            case.status = "PENDING_APPROVAL" if has_pending else "INVESTIGATING"
            await session.commit()

        cases = (
            await session.execute(
                select(IncidentCase).options(selectinload(IncidentCase.playbook_actions))
            )
        ).scalars().all()
        audits = (await session.execute(select(AuditLog))).scalars().all()

        print(f"Seeded {len(cases)} incident cases and {len(audits)} audit logs:")
        for c in cases:
            pending = sum(1 for a in c.playbook_actions if a.status == "PENDING_APPROVAL")
            print(f"  - {c.id}: [{c.severity}] {c.title} ({len(c.playbook_actions)} actions, {pending} pending)")


if __name__ == "__main__":
    asyncio.run(seed_database())
