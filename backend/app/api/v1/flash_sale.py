from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.schemas.product import ProductResponse, ProductListResponse
from app.services import flash_sale_service

router = APIRouter()


@router.get("/products", response_model=ProductListResponse)
async def list_flash_sale_products(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await flash_sale_service.get_flash_sale_products(db, page=page, page_size=page_size)


@router.post("/{product_id}/lottery")
async def enter_lottery(
    product_id: int,
    user: User = Depends(get_current_user),
):
    """参与秒杀抽签"""
    return await flash_sale_service.enter_lottery(user.id, product_id)


@router.get("/{product_id}/lottery/status")
async def lottery_status(
    product_id: int,
    user: User = Depends(get_current_user),
):
    """查询抽签结果"""
    return await flash_sale_service.get_lottery_status(user.id, product_id)
