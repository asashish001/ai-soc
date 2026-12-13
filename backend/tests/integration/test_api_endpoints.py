"""Integration tests for FastAPI endpoints (Healthz, Incidents, Playbooks, Audit)."""

import asyncio
from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.database import get_db
from app.main import app
from app.models.base import Base


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    db_path = tmp_path_factory.mktemp("aisoc_test") / "test_integration.db"
    test_engine = create_async_engine(f"sqlite+aiosqlite:///{db_path.as_posix()}", echo=False)
    TestSessionLocal = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autocommit=False,
        autoflush=False,
    )

    async def init_models():
        async with test_engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(init_models())

    async def override_get_db():
        async with TestSessionLocal() as session:
            try:
                yield session
            except Exception:
                await session.rollback()
                raise
            finally:
                await session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    asyncio.run(test_engine.dispose())


def test_healthz_endpoint(client):
    """Verify /api/v1/healthz returns healthy status and loaded policies."""
    response = client.get("/api/v1/healthz")
    assert response.status_code == 200
    data = response.json()
    assert "status" in data
    assert data["version"] == "1.0.0"
    assert data["components"]["policies_count"] >= 3


def test_ingest_telemetry_and_fetch_incident(client):
    """Ingest a normalized telemetry event and verify incident case creation."""
    event_payload = {
        "raw_log_id": "test-integ-log-001",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "source_type": "wazuh",
        "event_type": "process_creation",
        "severity": 8,
        "host_id": "db-prod-01.corp.local",
        "user": "dbadmin@corp.local",
        "src_ip": "10.0.2.15",
        "rule_id": "Rule-Wazuh-99",
        "mitre_technique_id": "T1059.001",
        "description": "Suspicious execution of cmd.exe spawned by postgres service",
        "raw_payload": {"process": "cmd.exe", "parent": "postgres.exe"},
    }

    response = client.post("/api/v1/incidents/ingest", json=event_payload)
    assert response.status_code == 201
    created_case = response.json()
    assert created_case["risk_score"] > 0
    case_id = created_case["id"]

    # Verify fetching case by ID
    get_res = client.get(f"/api/v1/incidents/{case_id}")
    assert get_res.status_code == 200
    case_data = get_res.json()
    assert case_data["id"] == case_id
    assert "risk_breakdown" in case_data
    assert len(case_data["playbook_actions"]) >= 1


def test_pending_playbooks_and_mfa_approval(client):
    """Verify listing pending playbooks and performing human-approved sign-off."""
    # 1. Fetch pending playbooks
    pending_res = client.get("/api/v1/playbooks/pending")
    assert pending_res.status_code == 200
    pending_actions = pending_res.json()

    # Find an action that is PENDING_APPROVAL
    if pending_actions:
        action = pending_actions[0]
        action_id = action["id"]

        # 2. Approve action with valid mock MFA headers
        headers = {
            "X-Actor-ID": "alex.admin",
            "X-Actor-Role": "soc_approver",
            "X-Mfa-Verified": "true",
        }
        approval_payload = {"notes": "Verified legitimate threat. Approved."}

        approve_res = client.post(
            f"/api/v1/playbooks/{action_id}/approve",
            json=approval_payload,
            headers=headers,
        )
        assert approve_res.status_code == 200
        approved_data = approve_res.json()
        assert approved_data["status"] == "EXECUTED"
        assert approved_data["approver_id"] == "alex.admin"


def test_audit_ledger_records_logged(client):
    """Verify audit records can be queried through /api/v1/audit/logs."""
    headers = {
        "X-Actor-ID": "auditor.morgan",
        "X-Actor-Role": "soc_analyst",
    }
    res = client.get("/api/v1/audit/logs", headers=headers)
    assert res.status_code == 200
    logs = res.json()
    assert isinstance(logs, list)
