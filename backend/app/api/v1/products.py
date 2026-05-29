from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.product import ProductResponse, ProductListResponse
from app.services.product_service import ProductService

router = APIRouter()


@router.get("", response_model=ProductListResponse)
async def list_products(
    category_id: int | None = Query(None),
    keyword: str | None = Query(None),
    sort: str | None = Query(None, pattern="^(price_asc|price_desc|sales)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await ProductService.list_products(
        db, page=page, page_size=page_size,
        category_id=category_id, keyword=keyword, sort=sort,
    )


@router.get("/hot", response_model=list[ProductResponse])
async def hot_products(
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    return await ProductService.get_hot_products(db, limit=limit)


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(product_id: int, db: AsyncSession = Depends(get_db)):
    return await ProductService.get_product(db, product_id)
