"""AI 客服 API 测试：会话创建、消息历史、健康检查。"""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_health(client: AsyncClient):
    resp = await client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_create_chat_session(client: AsyncClient):
    resp = await client.post("/api/v1/chat/sessions")
    assert resp.status_code == 201
    data = resp.json()
    assert data["id"] > 0
    assert len(data["session_key"]) == 16
    assert data["status"] == "active"


@pytest.mark.asyncio
async def test_get_chat_history(client: AsyncClient):
    # 创建会话
    resp = await client.post("/api/v1/chat/sessions")
    session_id = resp.json()["id"]

    resp = await client.get(f"/api/v1/chat/sessions/{session_id}/messages")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_create_session_authenticated(client: AsyncClient, auth_headers):
    resp = await client.post("/api/v1/chat/sessions", headers=auth_headers)
    assert resp.status_code == 201
