from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.models.address import Address
from app.schemas.address import AddressCreate, AddressUpdate


class AddressService:

    @staticmethod
    async def list_addresses(db: AsyncSession, user_id: int) -> list[Address]:
        result = await db.execute(
            select(Address)
            .where(Address.user_id == user_id)
            .order_by(Address.is_default.desc(), Address.updated_at.desc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def create_address(db: AsyncSession, user_id: int, data: AddressCreate) -> Address:
        if data.is_default:
            await db.execute(
                update(Address)
                .where(Address.user_id == user_id)
                .values(is_default=False)
            )
        address = Address(user_id=user_id, **data.model_dump())
        db.add(address)
        await db.commit()
        await db.refresh(address)
        return address

    @staticmethod
    async def update_address(db: AsyncSession, address_id: int, user_id: int, data: AddressUpdate) -> Address:
        address = await db.get(Address, address_id)
        if not address or address.user_id != user_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="地址不存在")

        update_data = data.model_dump(exclude_unset=True)
        if update_data.get("is_default"):
            await db.execute(
                update(Address)
                .where(Address.user_id == user_id)
                .values(is_default=False)
            )
        for key, val in update_data.items():
            setattr(address, key, val)
        await db.commit()
        await db.refresh(address)
        return address

    @staticmethod
    async def delete_address(db: AsyncSession, address_id: int, user_id: int):
        address = await db.get(Address, address_id)
        if not address or address.user_id != user_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="地址不存在")
        await db.delete(address)
        await db.commit()

    @staticmethod
    async def get_default(db: AsyncSession, user_id: int) -> Address | None:
        result = await db.execute(
            select(Address)
            .where(Address.user_id == user_id, Address.is_default == True)
            .limit(1)
        )
        return result.scalar_one_or_none()
