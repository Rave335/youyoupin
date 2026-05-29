from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

from app.config import settings


class Base(DeclarativeBase):
    pass


# Lazy init — avoids importing aiomysql / creating engine at module level
_engine = None
_sessionmaker = None


def _get_engine():
    global _engine
    if _engine is None:
        _engine = create_async_engine(
            settings.db_url, echo=settings.DEBUG, pool_size=20, max_overflow=10
        )
    return _engine


def _get_sessionmaker():
    global _sessionmaker
    if _sessionmaker is None:
        _sessionmaker = async_sessionmaker(_get_engine(), class_=AsyncSession, expire_on_commit=False)
    return _sessionmaker


async def get_db() -> AsyncSession:
    maker = _get_sessionmaker()
    async with maker() as session:
        try:
            yield session
        finally:
            await session.close()
