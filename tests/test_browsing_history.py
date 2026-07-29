import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.models.browsing_history import BrowsingHistory
from app.models.category import Category
from app.models.product import Product
from app.models.user import User


@pytest.mark.asyncio
async def test_record_view_dedupes_existing_history(
    client: AsyncClient,
    auth_headers,
    db_sessionmaker,
):
    async with db_sessionmaker() as session:
        user = (
            await session.execute(select(User).where(User.email == "test@example.com"))
        ).scalar_one()
        category = Category(name="测试分类", sort_order=0, is_active=True)
        session.add(category)
        await session.flush()

        product = Product(
            category_id=category.id,
            name="测试商品",
            slug="test-browsing-product",
            price=99.00,
            stock=10,
            status="published",
        )
        session.add(product)
        await session.flush()

        session.add_all(
            [
                BrowsingHistory(user_id=user.id, product_id=product.id),
                BrowsingHistory(user_id=user.id, product_id=product.id),
            ]
        )
        await session.commit()

    resp = await client.post(
        "/api/v1/browsing-history",
        headers=auth_headers,
        json={"product_id": product.id},
    )
    assert resp.status_code == 201

    async with db_sessionmaker() as session:
        rows = (
            await session.execute(
                select(BrowsingHistory).where(
                    BrowsingHistory.user_id == user.id,
                    BrowsingHistory.product_id == product.id,
                )
            )
        ).scalars().all()
        assert len(rows) == 1
