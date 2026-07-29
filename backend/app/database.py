from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from typing import AsyncGenerator
from app.config import settings


class Base(DeclarativeBase):
    pass


# 懒初始化 — 避免在模块级别导入 aiomysql / 创建引擎
_engine = None
_sessionmaker = None


def _get_engine():
    global _engine
    if _engine is None:
        _engine = create_async_engine(
            settings.db_url, echo=settings.DEBUG, pool_size=30, max_overflow=30, pool_recycle=3600
        )
    return _engine


def _get_sessionmaker():
    global _sessionmaker
    if _sessionmaker is None:
        _sessionmaker = async_sessionmaker(_get_engine(), class_=AsyncSession, expire_on_commit=False)
    return _sessionmaker


async def get_db() -> AsyncGenerator[AsyncSession,None]:
    maker = _get_sessionmaker()
    async with maker() as session:
        try:
            yield session
        finally:
            await session.close()


def async_session_factory():
    """返回 async sessionmaker，用于需要手动管理 session 生命周期的场景（如 WebSocket）。"""
    return _get_sessionmaker()()
