"""Playbook Dispatcher service enforcing 4-tier human gating, MFA validation, and append-only audit logging."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import ApprovalRequiredError
from app.models.case import IncidentCase
from app.models.playbook import PlaybookAction
from app.models.audit import AuditLog


class PlaybookDispatcher:
    """Dispatches and gates security playbook executions according to risk tier."""

    async def approve_and_dispatch(
        self,
        session: AsyncSession,
        action_id: uuid.UUID,
        actor_id: str,
        actor_role: str,
        mfa_verified: bool = False,
        mfa_verified_at: datetime | None = None,
        notes: str | None = None,
    ) -> PlaybookAction:
        """Approve a PENDING_APPROVAL action, verify MFA prerequisites, log audit entry, and execute."""
        stmt = select(PlaybookAction).where(PlaybookAction.id == action_id)
        result = await session.execute(stmt)
        action = result.scalar_one_or_none()

        if not action:
            raise ValueError(f"Playbook action not found: {action_id}")

        tier = action.action_tier.upper()

        # Tier Governance Checks
        if tier in ("MEDIUM", "HIGH", "VERY_HIGH"):
            # Role check: Must have approver role
            if actor_role != "soc_approver" and actor_role != "admin":
                raise ApprovalRequiredError(
                    action_id=str(action_id),
                    tier=tier,
                    detail=f"Actor role '{actor_role}' does not have 'soc_approver' permissions.",
                )

            # MFA check: High and Very High tiers require confirmed MFA
            if not mfa_verified:
                raise ApprovalRequiredError(
                    action_id=str(action_id),
                    tier=tier,
                    detail="Step-Up Multi-Factor Authentication (MFA) verification required to execute this action.",
                )

            # Step-Up MFA staleness check for VERY_HIGH tier
            if tier == "VERY_HIGH" and mfa_verified_at:
                now_utc = datetime.now(timezone.utc)
                age_minutes = (now_utc - mfa_verified_at).total_seconds() / 60.0
                if age_minutes > settings.MAX_STEP_UP_MFA_AGE_MINUTES:
                    raise ApprovalRequiredError(
                        action_id=str(action_id),
                        tier=tier,
                        detail=f"Step-Up MFA challenge expired ({age_minutes:.1f}m > {settings.MAX_STEP_UP_MFA_AGE_MINUTES}m max). Please re-authenticate.",
                    )

        # Transition state
        previous_state = action.status
        action.status = "HUMAN_APPROVED"
        action.approver_id = actor_id
        action.mfa_verified_at = mfa_verified_at or datetime.now(timezone.utc)
        action.approval_signature = f"sig:{actor_id}:{datetime.now(timezone.utc).isoformat()}"

        # 1. Write immutable approval audit record
        approval_audit = AuditLog(
            case_id=action.case_id,
            action_id=action.id,
            actor_id=actor_id,
            actor_role=actor_role,
            action_tier=tier,
            action_type="HUMAN_APPROVE",
            target_asset=action.target_asset,
            state_before=previous_state,
            state_after="HUMAN_APPROVED",
            mfa_claim_present=mfa_verified,
            mfa_verified_at=action.mfa_verified_at,
            execution_stdout=notes or "Human sign-off granted by authorized SOC analyst.",
        )
        session.add(approval_audit)

        # 2. Simulate worker execution
        stdout, stderr, success = await self._execute_containment_worker(action)

        action.executed_at = datetime.now(timezone.utc)
        action.execution_stdout = stdout
        action.execution_stderr = stderr
        action.status = "EXECUTED" if success else "FAILED"

        # 3. Write immutable execution completion audit record
        execution_audit = AuditLog(
            case_id=action.case_id,
            action_id=action.id,
            actor_id="playbook_worker",
            actor_role="system",
            action_tier=tier,
            action_type="EXECUTE_SUCCESS" if success else "EXECUTE_FAIL",
            target_asset=action.target_asset,
            state_before="HUMAN_APPROVED",
            state_after=action.status,
            mfa_claim_present=mfa_verified,
            mfa_verified_at=action.mfa_verified_at,
            execution_stdout=stdout,
            execution_stderr=stderr,
        )
        session.add(execution_audit)

        await session.commit()
        await session.refresh(action)
        return action

    async def _execute_containment_worker(self, action: PlaybookAction) -> tuple[str, str | None, bool]:
        """Simulate idempotent worker execution for containment playbooks."""
        act_name = action.action_name.lower()
        target = action.target_asset

        if "misp" in act_name:
            stdout = f"[Worker MISP]: Successfully queried IoC {target}. Verified 0 active malicious sighting records."
            return stdout, None, True

        elif "firewall" in act_name or "block_ip" in act_name:
            stdout = f"[Worker Firewall]: Added DROP rule on WAN interface for IP {target}. Rule ID: fw_rule_9841."
            return stdout, None, True

        elif "disable_user" in act_name:
            stdout = f"[Worker IAM]: Revoked all OAuth refresh tokens and set AccountEnabled=False for {target}."
            return stdout, None, True

        elif "isolate" in act_name:
            stdout = (
                f"[Worker Wazuh]: Sent active response 'host-isolate' to agent on {target}. "
                f"Isolated all NICs except SOC management port 10.0.1.5:1514."
            )
            return stdout, None, True

        return f"[Worker]: Unknown action '{action.action_name}' simulated successfully.", None, True


playbook_dispatcher = PlaybookDispatcher()
