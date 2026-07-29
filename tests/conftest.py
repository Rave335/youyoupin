"""pytest fixtures — 提供测试用的 FastAPI app、异步 HTTP 客户端、内存数据库。"""
import asyncio
import pytest
import pytest_asyncio

from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

from app.config import settings
from app.main import app
from app.database import Base, get_db

# SQLite 内存数据库（aiosqlite 驱动）
TEST_DB_URL = "sqlite+aiosqlite://"

_engine = None
_sessionmaker = None


def _get_test_engine():
    global _engine
    if _engine is None:
        _engine = create_async_engine(TEST_DB_URL, echo=False)
    return _engine


def _get_test_sessionmaker():
    global _sessionmaker
    if _sessionmaker is None:
        _sessionmaker = async_sessionmaker(_get_test_engine(), class_=AsyncSession, expire_on_commit=False)
    return _sessionmaker


async def override_get_db():
    maker = _get_test_sessionmaker()
    async with maker() as session:
        try:
            yield session
        finally:
            await session.close()


@pytest_asyncio.fixture(scope="session")
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(autouse=True)
async def setup_db():
    engine = _get_test_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture(autouse=True)
async def force_local_sms_mode():
    original_enabled = settings.SMS_ENABLED
    settings.SMS_ENABLED = False
    try:
        yield
    finally:
        settings.SMS_ENABLED = original_enabled


@pytest_asyncio.fixture
async def client():
    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.fixture
def db_sessionmaker():
    return _get_test_sessionmaker()


@pytest_asyncio.fixture
async def auth_headers(client: AsyncClient):
    """注册→登录→返回带 token 的 headers。"""
    from app.utils import sms

    phone = "13800138000"
    # 先发短信获取验证码
    await client.post("/api/v1/auth/send-sms", json={"phone": phone})
    # 从内存 store 取出验证码
    sms_code = sms._store[phone]["code"]

    await client.post("/api/v1/auth/register", json={
        "username": "testuser",
        "email": "test@example.com",
        "password": "test123456",
        "phone": phone,
        "sms_code": sms_code,
    })
    resp = await client.post("/api/v1/auth/login", json={
        "email": "test@example.com",
        "password": "test123456",
    })
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
