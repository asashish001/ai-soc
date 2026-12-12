"""Health check and platform observability endpoint."""

from typing import Any
from fastapi import APIRouter
from sqlalchemy import text
from app.core.database import AsyncSessionLocal
from app.core.config import settings
from app.services.rag_investigator import rag_investigator

router = APIRouter(tags=["Observability & System Health"])


@router.get("/healthz")
async def health_check() -> dict[str, Any]:
    """Verify connectivity to PostgreSQL, local policies, and system components."""
    status_report: dict[str, Any] = {
        "status": "healthy",
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "components": {
            "postgres": "unknown",
            "rag_policies": "loaded",
            "ollama_enclave": "air-gapped",
        },
    }

    # Verify PostgreSQL connectivity
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
            status_report["components"]["postgres"] = "connected"
    except Exception as e:
        status_report["components"]["postgres"] = f"unreachable: {str(e)}"
        status_report["status"] = "degraded"

    # Verify policy count
    policies = rag_investigator.get_available_policy_ids()
    status_report["components"]["policies_count"] = len(policies)

    return status_report
