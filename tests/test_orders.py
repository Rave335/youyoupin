"""订单 API 测试：创建、列表、详情、取消。"""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_list_orders_empty(client: AsyncClient, auth_headers):
    resp = await client.get("/api/v1/orders", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0


@pytest.mark.asyncio
async def test_list_orders_no_token(client: AsyncClient):
    resp = await client.get("/api/v1/orders")
    assert resp.status_code == 401


@pytest.mark.asyncio
async def test_get_order_not_found(client: AsyncClient, auth_headers):
    resp = await client.get("/api/v1/orders/99999", headers=auth_headers)
    assert resp.status_code == 404
