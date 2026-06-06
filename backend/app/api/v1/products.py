from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.product import ProductResponse, ProductListResponse
from app.services.product_service import ProductService
from app.cache.hot_ranking import HotRankingService

router = APIRouter()


@router.get("", response_model=ProductListResponse)
async def list_products(
    category_id: int | None = Query(None),
    keyword: str | None = Query(None),
    sort: str | None = Query(None, pattern="^(price_asc|price_desc|sales|newest)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await ProductService.list_products(
        db, page=page, page_size=page_size,
        category_id=category_id, keyword=keyword, sort=sort,
    )


@router.get("/hot-search", response_model=list[ProductResponse])
async def hot_search_ranking(
    limit: int = Query(8, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    """搜索栏热卖排名下拉：Redis ZSET 取 top，回查 MySQL 补全商品信息。"""
    items = await HotRankingService.get_top(limit)
    if not items:
        # Redis 为空时降级查 DB
        return await ProductService.get_hot_products(db, limit=limit)
    product_ids = [pid for pid, _ in items]
    return await ProductService.get_products_by_ids(db, product_ids)


@router.get("/hot", response_model=list[ProductResponse])
async def hot_products(
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    return await ProductService.get_hot_products(db, limit=limit)


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(product_id: int, db: AsyncSession = Depends(get_db)):
    return await ProductService.get_product(db, product_id)
