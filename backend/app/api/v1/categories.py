from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.models.category import Category
from app.schemas.product import CategoryResponse
from app.cache.cache_manager import CacheManager, CATEGORY_TREE_TTL
from typing import List
router = APIRouter()


def _build_tree(categories: list[Category], parent_id: int | None = None) -> list[CategoryResponse]:
    result = []
    for cat in categories:
        if cat.parent_id == parent_id:
            node = CategoryResponse(
                id=cat.id,
                name=cat.name,
                parent_id=cat.parent_id,
                sort_order=cat.sort_order,
                children=_build_tree(categories, cat.id),
            )
            result.append(node)
    return sorted(result, key=lambda x: x.sort_order)


@router.get("", response_model=list[CategoryResponse])
async def list_categories(db: AsyncSession = Depends(get_db)):
    async def factory():
        result = await db.execute(
            select(Category).where(Category.is_active == True).order_by(Category.sort_order)
        )
        categories:List[Category] = result.scalars().all()
        return _build_tree(categories)

    return await CacheManager.get_or_set(
        CacheManager.category_tree_key(), CATEGORY_TREE_TTL, factory
    )
