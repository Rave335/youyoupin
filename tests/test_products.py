"""商品 API 测试：列表、详情、热销、搜索。"""
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_list_products_empty(client: AsyncClient):
    resp = await client.get("/api/v1/products")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert data["items"] == []


@pytest.mark.asyncio
async def test_get_product_not_found(client: AsyncClient):
    resp = await client.get("/api/v1/products/99999")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_list_categories_empty(client: AsyncClient):
    resp = await client.get("/api/v1/categories")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_hot_products_empty(client: AsyncClient):
    resp = await client.get("/api/v1/products/hot")
    assert resp.status_code == 200
    assert resp.json() == []


@pytest.mark.asyncio
async def test_product_search(client: AsyncClient):
    resp = await client.get("/api/v1/products", params={"keyword": "手机"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
