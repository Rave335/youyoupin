from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel

from app.database import get_db
from app.models.user import User
from app.models.favorite import Favorite
from app.models.product import Product
from app.api.v1.deps import get_current_user

router = APIRouter()


class FavoriteCreate(BaseModel):
    product_id: int


@router.post("/favorites", status_code=201)
async def add_favorite(
    data: FavoriteCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    product = await db.execute(select(Product).where(Product.id == data.product_id))
    if not product.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="商品不存在")

    existing = await db.execute(
        select(Favorite).where(Favorite.user_id == current_user.id, Favorite.product_id == data.product_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="已收藏")

    fav = Favorite(user_id=current_user.id, product_id=data.product_id)
    db.add(fav)
    await db.commit()
    return {"status": "favorited"}


@router.delete("/favorites/{product_id}")
async def remove_favorite(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Favorite).where(Favorite.user_id == current_user.id, Favorite.product_id == product_id)
    )
    fav = result.scalar_one_or_none()
    if not fav:
        raise HTTPException(status_code=404, detail="未收藏")
    await db.delete(fav)
    await db.commit()
    return {"status": "removed"}


@router.get("/favorites")
async def list_favorites(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    count_q = select(func.count(Favorite.id)).where(Favorite.user_id == current_user.id)
    total = (await db.execute(count_q)).scalar() or 0

    query = (
        select(Favorite, Product)
        .join(Product, Favorite.product_id == Product.id)
        .where(Favorite.user_id == current_user.id)
        .order_by(Favorite.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await db.execute(query)
    rows = result.all()

    return {
        "items": [
            {
                "id": fav.id,
                "product_id": p.id,
                "name": p.name,
                "price": float(p.price),
                "discount_price": float(p.discount_price) if p.discount_price else None,
                "cover_image": p.cover_image,
                "stock": p.stock,
                "status": p.status,
                "favorited_at": fav.created_at.isoformat(),
            }
            for fav, p in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/favorites/check/{product_id}")
async def check_favorite(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Favorite).where(Favorite.user_id == current_user.id, Favorite.product_id == product_id)
    )
    return {"favorited": result.scalar_one_or_none() is not None}
