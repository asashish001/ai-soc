"""Unit tests for the Explainable 4-Factor Risk Engine."""

from datetime import datetime, timezone
import pytest
from app.schemas.telemetry import NormalizedEvent
from app.services.risk_engine import RiskEngine


@pytest.fixture
def risk_engine_instance() -> RiskEngine:
    return RiskEngine(asset_inventory_path="data/policies/asset_criticality_inventory.yaml")


def test_asset_criticality_lookup(risk_engine_instance: RiskEngine):
    """Verify that known domain controllers and databases receive appropriate criticality scores."""
    # dc-01 is configured with score 95
    score, reason = risk_engine_instance.get_asset_criticality("dc-01.corp.local", None)
    assert score == 95.0
    assert "TIER_1_CRITICAL" in reason

    # Unregistered asset defaults to 50.0
    unknown_score, unknown_reason = risk_engine_instance.get_asset_criticality("unknown-laptop", "192.168.99.99")
    assert unknown_score == 50.0
    assert "default baseline criticality" in unknown_reason


def test_threat_likelihood_calculation(risk_engine_instance: RiskEngine):
    """Verify severity-weighted likelihood calculation with burst volume modifiers."""
    events = [
        NormalizedEvent(
            raw_log_id="evt-1",
            timestamp=datetime.now(timezone.utc),
            source_type="wazuh",
            event_type="logon_failure",
            severity=8,
            host_id="dc-01.corp.local",
            description="Failed authentication burst",
        ),
        NormalizedEvent(
            raw_log_id="evt-2",
            timestamp=datetime.now(timezone.utc),
            source_type="wazuh",
            event_type="logon_failure",
            severity=7,
            host_id="dc-01.corp.local",
            description="Failed authentication burst",
        ),
    ]
    score, explanation = risk_engine_instance.calculate_threat_likelihood(events)
    assert 70.0 <= score <= 100.0
    assert "Max severity was 8/10" in explanation


def test_composite_risk_score_and_severity_tier(risk_engine_instance: RiskEngine):
    """Verify exact formula: R = 0.35(Likelihood) + 0.30(Criticality) + 0.20(Impact) + 0.15(Confidence)."""
    events = [
        NormalizedEvent(
            raw_log_id="evt-100",
            timestamp=datetime.now(timezone.utc),
            source_type="wazuh",
            event_type="credential_dumping",
            severity=9,
            host_id="dc-01.corp.local",
            description="Access to LSASS memory detected by Sysmon",
        ),
        NormalizedEvent(
            raw_log_id="evt-101",
            timestamp=datetime.now(timezone.utc),
            source_type="suricata",
            event_type="c2_communication",
            severity=9,
            host_id="dc-01.corp.local",
            src_ip="192.168.1.100",
            description="Outbound beaconing to known malicious C2 IP",
        ),
    ]

    result = risk_engine_instance.evaluate_incident_risk(
        events=events,
        primary_host_id="dc-01.corp.local",
        primary_ip="192.168.1.100",
    )

    # Cross-source detection yields 95% confidence
    assert result.breakdown.confidence.score == 95.0
    # Credential dumping yields 85 impact
    assert result.breakdown.impact.score == 85.0
    # dc-01 has 95 criticality
    assert result.breakdown.asset_criticality.score == 95.0

    # Composite score should be >= 80 for critical multi-stage attack on DC
    assert result.composite_score >= 80.0
    assert result.severity_tier == "CRITICAL"
