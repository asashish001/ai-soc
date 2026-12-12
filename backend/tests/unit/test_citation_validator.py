"""Unit tests for Evidence-Grounded Citation Validation (Mandatory Security Rule)."""

from datetime import datetime, timezone
import pytest
from app.core.exceptions import CitationValidationError
from app.schemas.investigation import (
    AIInvestigationResult,
    ForensicTimelineNode,
    InvestigationClaim,
)


def test_valid_citations_pass_verification():
    """Verify that an AI investigation citing only existing event_ids and policy_ids passes."""
    valid_events = ["evt-uuid-001", "evt-uuid-002"]
    valid_policies = ["POL-001", "POL-002"]

    result = AIInvestigationResult(
        summary="Suspicious PowerShell command [event_id: evt-uuid-001] violated standard [policy_id: POL-001].",
        mitre_techniques=["T1059.001"],
        claims=[
            InvestigationClaim(
                statement="Command execution initiated at [event_id: evt-uuid-001].",
                citations=["[event_id: evt-uuid-001]"],
            )
        ],
        timeline=[
            ForensicTimelineNode(
                event_id="evt-uuid-001",
                timestamp=datetime.now(timezone.utc),
                source="wazuh",
                mitre_technique_id="T1059.001",
                action_summary="PowerShell executed with -EncodedCommand",
            )
        ],
        recommended_action_names=["isolate_endpoint"],
        valid_event_ids=valid_events,
        valid_policy_ids=valid_policies,
    )

    # Calling verify_evidence_grounding() should succeed without error
    validated = result.verify_evidence_grounding()
    assert validated is not None
    assert "evt-uuid-001" in validated.summary


def test_fabricated_event_id_raises_citation_validation_error():
    """Mandatory Security Test: Fabricated [event_id: fake-uuid] must trigger CitationValidationError."""
    valid_events = ["evt-real-100"]
    valid_policies = ["POL-001"]

    with pytest.raises(CitationValidationError) as exc_info:
        result = AIInvestigationResult(
            summary="Attack detected at [event_id: evt-real-100] followed by fabricated lateral move [event_id: fake-uuid-999].",
            mitre_techniques=["T1059"],
            claims=[],
            timeline=[],
            recommended_action_names=[],
            valid_event_ids=valid_events,
            valid_policy_ids=valid_policies,
        )
        result.verify_evidence_grounding()

    assert "event_id:fake-uuid-999" in str(exc_info.value.extra)
    assert exc_info.value.status_code == 422


def test_fabricated_policy_id_raises_citation_validation_error():
    """Verify that citing a non-existent company policy is caught and rejected."""
    valid_events = ["evt-real-100"]
    valid_policies = ["POL-001"]

    with pytest.raises(CitationValidationError) as exc_info:
        result = AIInvestigationResult(
            summary="Activity [event_id: evt-real-100] governed by made-up rule [policy_id: POL-FAKE-POLICY].",
            mitre_techniques=["T1059"],
            claims=[],
            timeline=[],
            recommended_action_names=[],
            valid_event_ids=valid_events,
            valid_policy_ids=valid_policies,
        )
        result.verify_evidence_grounding()

    assert "policy_id:POL-FAKE-POLICY" in str(exc_info.value.extra)
