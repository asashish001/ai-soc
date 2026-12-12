"""Unit tests for Playbook Dispatcher human-in-the-loop gating (Mandatory Security Rule)."""

import asyncio
import uuid
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock
import pytest

from app.core.exceptions import ApprovalRequiredError
from app.models.playbook import PlaybookAction
from app.services.playbook_dispatcher import PlaybookDispatcher


def test_high_tier_action_without_mfa_raises_approval_required_error():
    """Mandatory Security Test: HIGH tier action without verified MFA raises ApprovalRequiredError (HTTP 403)."""

    async def _test():
        dispatcher = PlaybookDispatcher()
        action_id = uuid.uuid4()
        mock_action = PlaybookAction(
            id=action_id,
            case_id=uuid.uuid4(),
            action_name="disable_user_account",
            description="Disable compromised user",
            action_tier="HIGH",
            target_asset="jdoe@corp.local",
            status="PENDING_APPROVAL",
        )

        mock_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = mock_action
        mock_session.execute.return_value = mock_result

        with pytest.raises(ApprovalRequiredError) as exc_info:
            await dispatcher.approve_and_dispatch(
                session=mock_session,
                action_id=action_id,
                actor_id="alex.admin",
                actor_role="soc_approver",
                mfa_verified=False,  # MFA not completed!
            )

        assert exc_info.value.status_code == 403
        assert "Step-Up Multi-Factor Authentication" in exc_info.value.detail

    asyncio.run(_test())


def test_insufficient_role_raises_approval_required_error():
    """Verify that a user without 'soc_approver' cannot approve MEDIUM or HIGH actions."""

    async def _test():
        dispatcher = PlaybookDispatcher()
        action_id = uuid.uuid4()
        mock_action = PlaybookAction(
            id=action_id,
            case_id=uuid.uuid4(),
            action_name="block_firewall_ip",
            description="Block malicious IP",
            action_tier="MEDIUM",
            target_asset="203.0.113.5",
            status="PENDING_APPROVAL",
        )

        mock_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = mock_action
        mock_session.execute.return_value = mock_result

        with pytest.raises(ApprovalRequiredError) as exc_info:
            await dispatcher.approve_and_dispatch(
                session=mock_session,
                action_id=action_id,
                actor_id="intern.viewer",
                actor_role="soc_viewer",  # Only viewer role!
                mfa_verified=True,
            )

        assert exc_info.value.status_code == 403
        assert "soc_approver" in exc_info.value.detail

    asyncio.run(_test())


def test_successful_approval_updates_state_and_records_audit():
    """Verify that a valid approval with MFA transitions state and records an AuditLog."""

    async def _test():
        dispatcher = PlaybookDispatcher()
        action_id = uuid.uuid4()
        case_id = uuid.uuid4()
        mock_action = PlaybookAction(
            id=action_id,
            case_id=case_id,
            action_name="isolate_endpoint",
            description="Isolate endpoint via Wazuh",
            action_tier="VERY_HIGH",
            target_asset="srv-db-01.corp.local",
            status="PENDING_APPROVAL",
        )

        mock_session = AsyncMock()
        mock_result = MagicMock()
        mock_result.scalar_one_or_none.return_value = mock_action
        mock_session.execute.return_value = mock_result

        approved_action = await dispatcher.approve_and_dispatch(
            session=mock_session,
            action_id=action_id,
            actor_id="senior.analyst",
            actor_role="soc_approver",
            mfa_verified=True,
            mfa_verified_at=datetime.now(timezone.utc),
            notes="Confirmed Ransomware precursor behavior. Authorizing immediate isolation.",
        )

        assert approved_action.status == "EXECUTED"
        assert approved_action.approver_id == "senior.analyst"
        assert approved_action.execution_stdout is not None
        assert mock_session.add.call_count >= 2
        assert mock_session.commit.called

    asyncio.run(_test())
