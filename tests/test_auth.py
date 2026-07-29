"""认证 API 测试：注册、登录、刷新令牌、个人信息。"""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_and_login(client: AsyncClient):
    from app.utils import sms

    phone = "13900000001"
    await client.post("/api/v1/auth/send-sms", json={"phone": phone})
    code = sms._store[phone]["code"]

    # 注册
    resp = await client.post("/api/v1/auth/register", json={
        "username": "user1", "email": "user1@test.com",
        "password": "pass123456", "phone": phone, "sms_code": code,
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["username"] == "user1"
    assert data["email"] == "user1@test.com"
    assert data["role"] == "customer"

    # 登录
    resp = await client.post("/api/v1/auth/login", json={
        "email": "user1@test.com", "password": "pass123456",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert "refresh_token" in data


@pytest.mark.asyncio
async def test_register_duplicate_email(client: AsyncClient):
    from app.utils import sms

    phone = "13900000002"
    await client.post("/api/v1/auth/send-sms", json={"phone": phone})
    code = sms._store[phone]["code"]

    await client.post("/api/v1/auth/register", json={
        "username": "dup1", "email": "dup@test.com",
        "password": "pass123456", "phone": phone, "sms_code": code,
    })

    phone2 = "13900000003"
    await client.post("/api/v1/auth/send-sms", json={"phone": phone2})
    code2 = sms._store[phone2]["code"]

    resp = await client.post("/api/v1/auth/register", json={
        "username": "dup2", "email": "dup@test.com",
        "password": "pass123456", "phone": phone2, "sms_code": code2,
    })
    assert resp.status_code == 409


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient, auth_headers):
    resp = await client.post("/api/v1/auth/login", json={
        "email": "test@example.com", "password": "wrongpassword",
    })
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_me(client: AsyncClient, auth_headers):
    resp = await client.get("/api/v1/auth/me", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["email"] == "test@example.com"
    assert data["role"] == "customer"


@pytest.mark.asyncio
async def test_get_me_no_token(client: AsyncClient):
    resp = await client.get("/api/v1/auth/me")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_update_me(client: AsyncClient, auth_headers):
    resp = await client.put("/api/v1/auth/me", headers=auth_headers, json={
        "username": "newusername",
    })
    assert resp.status_code == 200
    assert resp.json()["username"] == "newusername"


@pytest.mark.asyncio
async def test_register_and_phone_login_with_aliyun_sms_mode(client: AsyncClient, monkeypatch):
    from app.config import settings
    from app.utils import sms

    phone = "13900000009"
    sent_calls: list[tuple[str, int]] = []
    verified_calls: list[tuple[str, str]] = []

    def fake_send(phone_number: str, valid_seconds: int) -> None:
        sent_calls.append((phone_number, valid_seconds))

    def fake_check(phone_number: str, verify_code: str) -> bool:
        verified_calls.append((phone_number, verify_code))
        return verify_code == "654321"

    monkeypatch.setattr(sms, "send_aliyun_sms_verify_code", fake_send)
    monkeypatch.setattr(sms, "check_aliyun_sms_verify_code", fake_check)
    settings.SMS_ENABLED = True

    resp = await client.post("/api/v1/auth/send-sms", json={"phone": phone})
    assert resp.status_code == 200
    assert sent_calls == [(phone, settings.SMS_VALID_TIME)]
    assert phone not in sms._store

    resp = await client.post("/api/v1/auth/register", json={
        "username": "aliyunuser",
        "email": "aliyun@test.com",
        "password": "pass123456",
        "phone": phone,
        "sms_code": "654321",
    })
    assert resp.status_code == 201

    resp = await client.post("/api/v1/auth/login/phone", json={
        "phone": phone,
        "sms_code": "654321",
    })
    assert resp.status_code == 200
    assert verified_calls == [(phone, "654321"), (phone, "654321")]


@pytest.mark.asyncio
async def test_register_returns_502_when_aliyun_verify_fails(client: AsyncClient, monkeypatch):
    from app.config import settings
    from app.services.sms_provider import SmsVerificationError
    from app.utils import sms

    def fake_check(_phone_number: str, _verify_code: str) -> bool:
        raise SmsVerificationError("upstream unavailable")

    monkeypatch.setattr(sms, "check_aliyun_sms_verify_code", fake_check)
    settings.SMS_ENABLED = True

    resp = await client.post("/api/v1/auth/register", json={
        "username": "aliyunfail",
        "email": "aliyunfail@test.com",
        "password": "pass123456",
        "phone": "13900000010",
        "sms_code": "123456",
    })
    assert resp.status_code == 502
    assert resp.json()["detail"] == "短信验证码校验失败，请稍后重试"
