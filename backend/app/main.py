"""FastAPI main entrypoint for AI-SOC backend API."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.endpoints import audit, health, incidents, playbooks
from app.core.config import settings
from app.core.database import engine
from app.core.exceptions import AISOCError, aisoc_exception_handler
from app.models.base import Base


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan context: initialize database tables and services."""
    # In development mode, auto-create tables if they do not exist
    if settings.ENVIRONMENT == "development":
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    yield
    # Cleanup database engine pools on shutdown
    await engine.dispose()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "AI-SOC: AI-Powered Security Operations Center for Small Businesses.\n\n"
        "Features evidence-grounded local AI investigation, explainable 4-factor risk scoring, "
        "and human-in-the-loop MFA-gated response containment."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Exception handlers adhering to RFC 7807 Problem Details
app.add_exception_handler(AISOCError, aisoc_exception_handler)

# CORS configuration for React Analyst Workbench
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://localhost:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register route modules under /api/v1
app.include_router(health.router, prefix=settings.API_V1_PREFIX)
app.include_router(incidents.router, prefix=settings.API_V1_PREFIX)
app.include_router(playbooks.router, prefix=settings.API_V1_PREFIX)
app.include_router(audit.router, prefix=settings.API_V1_PREFIX)


@app.get("/", tags=["Root"])
async def root() -> dict[str, str]:
    """Root endpoint redirecting analysts to system documentation."""
    return {
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs_url": "/docs",
        "health_url": f"{settings.API_V1_PREFIX}/healthz",
    }
