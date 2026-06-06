from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.schemas.after_sale import AfterSaleCreate, AfterSaleResponse
from app.services.after_sale_service import AfterSaleService

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.post("", response_model=AfterSaleResponse, status_code=201)
async def create_after_sale(
    data: AfterSaleCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await AfterSaleService.create(db, user.id, data)


@router.get("")
async def list_after_sales(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await AfterSaleService.list_by_user(db, user.id, page, page_size)


@router.get("/{after_sale_id}", response_model=AfterSaleResponse)
async def get_after_sale(
    after_sale_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await AfterSaleService.get(db, user.id, after_sale_id)


@router.post("/{after_sale_id}/cancel", response_model=AfterSaleResponse)
async def cancel_after_sale(
    after_sale_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await AfterSaleService.cancel(db, user.id, after_sale_id)
