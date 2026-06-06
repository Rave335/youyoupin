from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.schemas.address import AddressCreate, AddressUpdate, AddressResponse
from app.services.address_service import AddressService

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.get("", response_model=list[AddressResponse])
async def list_addresses(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await AddressService.list_addresses(db, user.id)


@router.post("", response_model=AddressResponse, status_code=201)
async def create_address(
    data: AddressCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await AddressService.create_address(db, user.id, data)


@router.put("/{address_id}", response_model=AddressResponse)
async def update_address(
    address_id: int,
    data: AddressUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await AddressService.update_address(db, address_id, user.id, data)


@router.delete("/{address_id}", status_code=204)
async def delete_address(
    address_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    await AddressService.delete_address(db, address_id, user.id)


@router.get("/default", response_model=AddressResponse)
async def get_default_address(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    address = await AddressService.get_default(db, user.id)
    if not address:
        addresses = await AddressService.list_addresses(db, user.id)
        if addresses:
            return addresses[0]
        from fastapi import HTTPException, status as http_status
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="暂无收货地址")
    return address
