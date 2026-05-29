from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from sqlalchemy.orm import selectinload

from app.models.cart import CartItem
from app.models.product import Product
from app.schemas.cart import CartItemCreate, CartItemUpdate, CartItemResponse, CartResponse


class CartService:
    @staticmethod
    async def get_cart(db: AsyncSession, user_id: int) -> CartResponse:
        result = await db.execute(
            select(CartItem).where(CartItem.user_id == user_id)
        )
        items = result.scalars().all()

        cart_items = []
        total_amount = 0.0
        for item in items:
            product = await db.get(Product, item.product_id)
            if not product or product.status != "published":
                continue
            price = product.discount_price if product.discount_price else product.price
            cart_items.append(CartItemResponse(
                id=item.id,
                product_id=product.id,
                product_name=product.name,
                cover_image=product.cover_image,
                price=float(product.price),
                discount_price=float(product.discount_price) if product.discount_price else None,
                quantity=item.quantity,
                stock=product.stock,
            ))
            total_amount += price * item.quantity

        return CartResponse(
            items=cart_items,
            total_count=sum(i.quantity for i in cart_items),
            total_amount=round(total_amount, 2),
        )

    @staticmethod
    async def add_item(db: AsyncSession, user_id: int, data: CartItemCreate) -> CartItemResponse:
        product = await db.get(Product, data.product_id)
        if not product or product.status != "published":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="商品不存在")

        result = await db.execute(
            select(CartItem).where(
                CartItem.user_id == user_id,
                CartItem.product_id == data.product_id,
            )
        )
        item = result.scalar_one_or_none()

        if item:
            item.quantity += data.quantity
        else:
            item = CartItem(user_id=user_id, product_id=data.product_id, quantity=data.quantity)
            db.add(item)

        await db.commit()
        await db.refresh(item)

        price = product.discount_price if product.discount_price else product.price
        return CartItemResponse(
            id=item.id,
            product_id=product.id,
            product_name=product.name,
            cover_image=product.cover_image,
            price=float(product.price),
            discount_price=float(product.discount_price) if product.discount_price else None,
            quantity=item.quantity,
            stock=product.stock,
        )

    @staticmethod
    async def update_item(db: AsyncSession, user_id: int, item_id: int, data: CartItemUpdate) -> CartItemResponse:
        result = await db.execute(
            select(CartItem).where(CartItem.id == item_id, CartItem.user_id == user_id)
        )
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="购物车项不存在")

        item.quantity = data.quantity
        await db.commit()
        await db.refresh(item)

        product = await db.get(Product, item.product_id)
        price = product.discount_price if product.discount_price else product.price
        return CartItemResponse(
            id=item.id,
            product_id=product.id,
            product_name=product.name,
            cover_image=product.cover_image,
            price=float(product.price),
            discount_price=float(product.discount_price) if product.discount_price else None,
            quantity=item.quantity,
            stock=product.stock,
        )

    @staticmethod
    async def remove_item(db: AsyncSession, user_id: int, item_id: int) -> None:
        result = await db.execute(
            select(CartItem).where(CartItem.id == item_id, CartItem.user_id == user_id)
        )
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="购物车项不存在")
        await db.delete(item)
        await db.commit()

    @staticmethod
    async def clear_cart(db: AsyncSession, user_id: int) -> None:
        await db.execute(delete(CartItem).where(CartItem.user_id == user_id))
        await db.commit()
