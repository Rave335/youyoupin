from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete
from pydantic import BaseModel

from app.database import get_db
from app.models.user import User
from app.models.browsing_history import BrowsingHistory
from app.models.product import Product
from app.api.v1.deps import get_current_user

router = APIRouter()

MAX_HISTORY = 20


class HistoryCreate(BaseModel):
    product_id: int


async def _dedupe_user_history(db: AsyncSession, user_id: int) -> None:
    result = await db.execute(
        select(BrowsingHistory)
        .where(BrowsingHistory.user_id == user_id)
        .order_by(
            BrowsingHistory.product_id.asc(),
            BrowsingHistory.viewed_at.desc(),
            BrowsingHistory.id.desc(),
        )
    )
    rows = result.scalars().all()
    seen_products: set[int] = set()
    duplicate_ids: list[int] = []
    for row in rows:
        if row.product_id in seen_products:
            duplicate_ids.append(row.id)
            continue
        seen_products.add(row.product_id)

    if duplicate_ids:
        await db.execute(delete(BrowsingHistory).where(BrowsingHistory.id.in_(duplicate_ids)))


@router.post("/browsing-history", status_code=201)
async def record_view(
    data: HistoryCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await _dedupe_user_history(db, current_user.id)

    await db.execute(
        delete(BrowsingHistory).where(
            BrowsingHistory.user_id == current_user.id,
            BrowsingHistory.product_id == data.product_id,
        )
    )

    bh = BrowsingHistory(user_id=current_user.id, product_id=data.product_id)
    db.add(bh)
    await db.flush()

    count_q = select(func.count(BrowsingHistory.id)).where(BrowsingHistory.user_id == current_user.id)
    total = (await db.execute(count_q)).scalar() or 0
    if total > MAX_HISTORY:
        overflow = total - MAX_HISTORY
        subq = (
            select(BrowsingHistory.id)
            .where(BrowsingHistory.user_id == current_user.id)
            .order_by(BrowsingHistory.viewed_at.asc())
            .limit(overflow)
        )
        await db.execute(delete(BrowsingHistory).where(BrowsingHistory.id.in_(subq)))

    await db.commit()
    return {"status": "recorded"}


@router.get("/browsing-history")
async def list_history(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=20),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    count_q = select(func.count(BrowsingHistory.id)).where(BrowsingHistory.user_id == current_user.id)
    total = (await db.execute(count_q)).scalar() or 0

    query = (
        select(BrowsingHistory, Product)
        .join(Product, BrowsingHistory.product_id == Product.id)
        .where(BrowsingHistory.user_id == current_user.id)
        .order_by(BrowsingHistory.viewed_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await db.execute(query)
    rows = result.all()

    return {
        "items": [
            {
                "id": bh.id,
                "product_id": p.id,
                "name": p.name,
                "price": float(p.price),
                "discount_price": float(p.discount_price) if p.discount_price else None,
                "cover_image": p.cover_image,
                "stock": p.stock,
                "status": p.status,
                "viewed_at": bh.viewed_at.isoformat(),
            }
            for bh, p in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }
