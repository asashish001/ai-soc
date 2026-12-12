"""Custom domain exceptions adhering to RFC 7807 Problem Details for HTTP APIs."""

from typing import Any
from fastapi import Request, status
from fastapi.responses import JSONResponse


class AISOCError(Exception):
    """Base domain exception for all AI-SOC business and operational errors."""

    def __init__(
        self,
        title: str,
        detail: str,
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        error_type: str = "about:blank",
        extra: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(detail)
        self.title = title
        self.detail = detail
        self.status_code = status_code
        self.error_type = error_type
        self.extra = extra or {}


class ApprovalRequiredError(AISOCError):
    """Raised when a non-LOW tier playbook action is dispatched without valid human approval."""

    def __init__(
        self,
        action_id: str,
        tier: str,
        detail: str = "Human approval with valid MFA verification is required before executing this action.",
    ) -> None:
        super().__init__(
            title="Human Approval Required",
            detail=detail,
            status_code=status.HTTP_403_FORBIDDEN,
            error_type="urn:ai-soc:error:approval-required",
            extra={"action_id": action_id, "action_tier": tier},
        )


class CitationValidationError(AISOCError):
    """Raised when the LLM generates a claim citing a non-existent or fabricated event/policy ID."""

    def __init__(
        self,
        unverified_citations: list[str],
        detail: str = "AI investigation failed evidence verification: cited IDs not found in source context.",
    ) -> None:
        super().__init__(
            title="Citation Verification Failed",
            detail=detail,
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            error_type="urn:ai-soc:error:unverified-citation",
            extra={"unverified_citations": unverified_citations},
        )


class IncidentNotFoundError(AISOCError):
    """Raised when an incident case cannot be found by its UUID."""

    def __init__(self, case_id: str) -> None:
        super().__init__(
            title="Incident Case Not Found",
            detail=f"No incident case found with ID: {case_id}",
            status_code=status.HTTP_404_NOT_FOUND,
            error_type="urn:ai-soc:error:incident-not-found",
            extra={"case_id": case_id},
        )


class AuditIntegrityError(AISOCError):
    """Raised if an attempt is made to mutate or tamper with immutable audit logs."""

    def __init__(self, detail: str = "Audit logs are strictly append-only. Modification is prohibited.") -> None:
        super().__init__(
            title="Audit Ledger Integrity Violation",
            detail=detail,
            status_code=status.HTTP_400_BAD_REQUEST,
            error_type="urn:ai-soc:error:audit-tampering",
        )


async def aisoc_exception_handler(request: Request, exc: AISOCError) -> JSONResponse:
    """Format custom AISOCError exceptions into standard RFC 7807 Problem Details JSON."""
    problem_details = {
        "type": exc.error_type,
        "title": exc.title,
        "status": exc.status_code,
        "detail": exc.detail,
        "instance": str(request.url),
        **exc.extra,
    }
    return JSONResponse(status_code=exc.status_code, content=problem_details)
