"""Database connection and async session management using SQLAlchemy 2.0 and asyncpg."""

from collections.abc import AsyncGenerator
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from app.core.config import settings

# Select database driver with local SQLite fallback if asyncpg is not installed
db_uri = settings.POSTGRES_URI
try:
    if "asyncpg" in db_uri:
        import asyncpg  # noqa: F401
    engine: AsyncEngine = create_async_engine(
        db_uri,
        echo=settings.DEBUG and settings.ENVIRONMENT == "development",
        future=True,
        pool_size=10,
        max_overflow=20,
        pool_pre_ping=True,
    )
except (ImportError, ModuleNotFoundError):
    # Fallback to local SQLite for offline development and testing
    from pathlib import Path
    data_dir = (Path(__file__).resolve().parent.parent.parent.parent / "data").resolve()
    data_dir.mkdir(parents=True, exist_ok=True)
    sqlite_url = f"sqlite+aiosqlite:///{data_dir.as_posix()}/aisoc_dev.db"
    engine: AsyncEngine = create_async_engine(
        sqlite_url,
        echo=False,
        future=True,
    )

# Async session factory
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency for yielding transactional database sessions."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
