"""Synthetic Multi-Stage Attack Simulator for AI-SOC.

Generates realistic telemetry representing a multi-stage intrusion:
1. External brute-force attempt (Suricata / Wazuh)
2. Successful credential access & base64 encoded PowerShell execution (Sysmon / Wazuh)
3. Credential dumping via LSASS memory access (Sysmon)
4. Outbound C2 beaconing (Suricata)

Streams these events into the correlation engine and prints the resulting incident case.
"""

import asyncio
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

# Add backend directory to path
backend_dir = Path(__file__).resolve().parent.parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy import text
from app.core.config import settings
from app.models.base import Base
from app.schemas.telemetry import NormalizedEvent
from app.services.correlation_service import correlation_service
from app.services.rag_investigator import rag_investigator


async def get_simulation_session() -> tuple[async_sessionmaker[AsyncSession], Any]:
    """Connect to PostgreSQL or fall back to in-memory SQLite for local testing."""
    try:
        pg_engine = create_async_engine(settings.POSTGRES_URI, pool_pre_ping=True)
        async with pg_engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        print("[+] Connected to PostgreSQL 16 server.")
        return async_sessionmaker(pg_engine, expire_on_commit=False), pg_engine
    except Exception:
        print("[!] PostgreSQL server offline (Docker not started). Falling back to local in-memory SQLite.")
        sqlite_engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
        async with sqlite_engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        return async_sessionmaker(sqlite_engine, expire_on_commit=False), sqlite_engine


async def run_simulation():
    print("=" * 80)
    print("🛡️  AI-SOC: Synthetic Multi-Stage Threat Simulation")
    print("=" * 80)
    session_factory, sim_engine = await get_simulation_session()

    events_to_simulate = [
        # Stage 1: Brute force password spray from external IP
        NormalizedEvent(
            raw_log_id="evt-sysmon-901",
            timestamp=datetime.now(timezone.utc),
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
        # Stage 2: Obfuscated PowerShell execution following breach
        NormalizedEvent(
            raw_log_id="evt-wazuh-902",
            timestamp=datetime.now(timezone.utc),
            source_type="wazuh",
            event_type="process_creation",
            severity=8,
            host_id="dc-01.corp.local",
            user="jdoe@corp.local",
            src_ip="10.0.1.10",
            rule_id="Wazuh-Sysmon-Rule-0042",
            mitre_technique_id="T1059.001",
            description="PowerShell executed with -EncodedCommand JABjAGwAaQBlAG4AdAAgAD0AIABOAGUAdwAtAE8AYgBqAGUAYwB0...",
        ),
        # Stage 3: LSASS credential harvesting
        NormalizedEvent(
            raw_log_id="evt-sysmon-903",
            timestamp=datetime.now(timezone.utc),
            source_type="wazuh",
            event_type="credential_dumping",
            severity=10,
            host_id="dc-01.corp.local",
            user="jdoe@corp.local",
            rule_id="Sysmon-Event-10-LSASS-Access",
            mitre_technique_id="T1003.001",
            description="Unauthorized process opened handle with PROCESS_ALL_ACCESS to lsass.exe",
        ),
        # Stage 4: Outbound C2 beaconing
        NormalizedEvent(
            raw_log_id="evt-suricata-904",
            timestamp=datetime.now(timezone.utc),
            source_type="suricata",
            event_type="c2_communication",
            severity=9,
            host_id="dc-01.corp.local",
            src_ip="10.0.1.10",
            dest_ip="198.51.100.42",
            dest_port=443,
            rule_id="ET MALWARE Cobalt Strike Beacon Observed",
            mitre_technique_id="T1071.001",
            description="Cobalt Strike HTTPS C2 malleable profile signature matched outbound traffic",
        ),
    ]

    async with session_factory() as session:
        latest_case = None
        for i, event in enumerate(events_to_simulate, 1):
            print(f"\n[+] Ingesting Event {i}/{len(events_to_simulate)}: [{event.source_type.upper()}] {event.description[:60]}...")
            latest_case = await correlation_service.ingest_and_correlate(session=session, event=event)
            print(f"    -> Correlated Case ID: {latest_case.id}")
            print(f"    -> Updated Risk Score: {latest_case.risk_score}/100 ({latest_case.severity})")

        print("\n" + "=" * 80)
        print("🧠 Running Air-Gapped Local AI Forensic Investigation (RAG)...")
        print("=" * 80)

        investigation = await rag_investigator.investigate_incident(
            case_id=str(latest_case.id),
            events=events_to_simulate,
            strict_validation=True,
        )

        print("\n[AI Executive Forensic Summary]:")
        print(investigation.summary)

        print(f"\n[Identified MITRE ATT&CK Techniques]: {', '.join(investigation.mitre_techniques)}")

        print("\n[Forensic Chronological Timeline]:")
        for node in investigation.timeline:
            print(f"  • {node.timestamp.strftime('%H:%M:%S')} | [{node.mitre_technique_id}] {node.action_summary[:70]}")

        print("\n[Explainable 4-Factor Risk Breakdown]:")
        breakdown = latest_case.risk_breakdown
        for factor, details in breakdown.items():
            print(f"  • {factor.replace('_', ' ').title()}: {details['score']}/100 (Weight: {details['weight']}) -> {details['explanation']}")

        print("\n[Drafted Response Playbooks]:")
        # Query actions for case
        from sqlalchemy import select
        from app.models.playbook import PlaybookAction
        stmt = select(PlaybookAction).where(PlaybookAction.case_id == latest_case.id)
        actions = (await session.execute(stmt)).scalars().all()

        for act in actions:
            status_tag = f"[{act.status}]"
            print(f"  • {status_tag:<18} Tier: {act.action_tier:<9} Action: {act.action_name:<20} Target: {act.target_asset}")

    print("\n" + "=" * 80)
    print("✅ Simulation Completed Successfully!")
    print("=" * 80)


if __name__ == "__main__":
    asyncio.run(run_simulation())
