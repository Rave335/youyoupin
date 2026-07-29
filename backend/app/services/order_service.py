import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update

from app.models.order import Order, OrderItem
from app.models.cart import CartItem
from app.models.product import Product
from app.mq.tasks import TaskManager
from app.schemas.order import OrderCreate, OrderResponse, OrderItemResponse
from app.utils.distributed_lock import DistributedLock
from app.utils.logger import logger


async def _deduct_stock_atomic(db: AsyncSession, product_id: int, quantity: int) -> bool:
    """原子扣减库存：UPDATE ... SET stock = stock - :qty WHERE stock >= :qty。
    返回 True 表示扣减成功，False 表示库存不足。"""
    stmt = (
        update(Product)
        .where(Product.id == product_id, Product.stock >= quantity)
        .values(stock=Product.stock - quantity)
    )
    result = await db.execute(stmt)
    return result.rowcount > 0


class OrderService:
    @staticmethod
    def _generate_order_no() -> str:
        ts = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        return f"ORD{ts}{uuid.uuid4().hex[:6].upper()}"

    @staticmethod
    async def create_order(db: AsyncSession, user_id: int, data: OrderCreate) -> OrderResponse:
        # 1. 读购物车
        cart_result = await db.execute(
            select(CartItem).where(CartItem.user_id == user_id)
        )
        cart_items = cart_result.scalars().all()

        if not cart_items:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="购物车为空")

        # 2. 获取分布式锁 — 按 product_id 排序避免死锁
        product_ids = sorted({ci.product_id for ci in cart_items})
        locks: list[tuple[int, str]] = []  # [(product_id, token), ...]

        try:
            for pid in product_ids:
                token = await DistributedLock.acquire(f"product:{pid}", ttl=10, retry=5)
                if token is not None:
                    locks.append((pid, token))
                # Redis 不可用时降级为仅 DB 原子扣减保护

            # 3. 原子扣减库存
            order_items_data = []
            total_amount = 0.0

            for ci in cart_items:
                product = await db.get(Product, ci.product_id)
                if not product or product.status != "published":
                    continue

                success = await _deduct_stock_atomic(db, ci.product_id, ci.quantity)
                if not success:
                    # 重新读取最新库存
                    await db.refresh(product)
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"商品「{product.name}」库存不足（剩余 {product.stock}），"
                               f"需要 {ci.quantity} 件",
                    )

                unit_price = float(product.discount_price) if product.discount_price else float(product.price)
                subtotal = round(unit_price * ci.quantity, 2)
                total_amount += subtotal

                order_items_data.append({
                    "product": product,
                    "cart_item": ci,
                    "unit_price": unit_price,
                    "subtotal": subtotal,
                })

            # 4. 创建订单（满200减30）
            discount_amount = 30.0 if total_amount >= 200 else 0.0
            actual_amount = round(total_amount - discount_amount, 2)
            order = Order(
                order_no=OrderService._generate_order_no(),
                user_id=user_id,
                status="pending_payment",
                total_amount=round(total_amount, 2),
                discount_amount=discount_amount,
                actual_amount=actual_amount,
                address_snapshot=data.address_snapshot,
                remark=data.remark,
            )
            db.add(order)
            await db.flush()

            for oi in order_items_data:
                db.add(OrderItem(
                    order_id=order.id,
                    product_id=oi["product"].id,
                    product_name=oi["product"].name,
                    cover_image=oi["product"].cover_image,
                    unit_price=oi["unit_price"],
                    quantity=oi["cart_item"].quantity,
                    subtotal=oi["subtotal"],
                ))

            # 5. 清空购物车
            for ci in cart_items:
                await db.delete(ci)

            await db.commit()
            await db.refresh(order)

        except HTTPException:
            await db.rollback()
            raise
        except Exception:
            await db.rollback()
            raise
        finally:
            # 6. 释放所有锁
            for pid, token in locks:
                await DistributedLock.release(f"product:{pid}", token)

        # 7. 组装响应
        items_result = await db.execute(
            select(OrderItem).where(OrderItem.order_id == order.id)
        )
        db_items = items_result.scalars().all()

        try:
            await TaskManager.publish_order_created(order.id)
        except Exception:
            logger.exception(f"Failed to publish order.created for order_id={order.id}")

        return OrderResponse(
            id=order.id,
            order_no=order.order_no,
            status=order.status,
            total_amount=float(order.total_amount),
            discount_amount=float(order.discount_amount),
            actual_amount=float(order.actual_amount),
            address_snapshot=order.address_snapshot,
            remark=order.remark,
            paid_at=order.paid_at,
            created_at=order.created_at,
            items=[OrderItemResponse.model_validate(i) for i in db_items],
        )

    @staticmethod
    async def list_orders(
        db: AsyncSession, user_id: int, page: int = 1, page_size: int = 10, status_filter: str | None = None,
    ) -> dict:
        base = select(Order).where(Order.user_id == user_id)
        if status_filter:
            base = base.where(Order.status == status_filter)
        base = base.order_by(Order.created_at.desc())

        count_q = select(func.count()).select_from(base.subquery())
        total = (await db.execute(count_q)).scalar() or 0

        offset = (page - 1) * page_size
        result = await db.execute(base.offset(offset).limit(page_size))
        orders = result.scalars().all()

        items_list = []
        for order in orders:
            items_result = await db.execute(
                select(OrderItem).where(OrderItem.order_id == order.id)
            )
            db_items = items_result.scalars().all()
            items_list.append({
                "order": order,
                "items": [OrderItemResponse.model_validate(i) for i in db_items],
            })

        return {
            "items": [
                OrderResponse(
                    id=entry["order"].id,
                    order_no=entry["order"].order_no,
                    status=entry["order"].status,
                    total_amount=float(entry["order"].total_amount),
                    discount_amount=float(entry["order"].discount_amount),
                    actual_amount=float(entry["order"].actual_amount),
                    address_snapshot=entry["order"].address_snapshot,
                    remark=entry["order"].remark,
                    paid_at=entry["order"].paid_at,
                    created_at=entry["order"].created_at,
                    items=entry["items"],
                )
                for entry in items_list
            ],
            "total": total,
            "page": page,
            "page_size": page_size,
        }

    @staticmethod
    async def get_order(db: AsyncSession, user_id: int, order_id: int) -> OrderResponse:
        result = await db.execute(
            select(Order).where(Order.id == order_id, Order.user_id == user_id)
        )
        order = result.scalar_one_or_none()
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="订单不存在")

        items_result = await db.execute(
            select(OrderItem).where(OrderItem.order_id == order.id)
        )
        db_items = items_result.scalars().all()

        return OrderResponse(
            id=order.id,
            order_no=order.order_no,
            status=order.status,
            total_amount=float(order.total_amount),
            discount_amount=float(order.discount_amount),
            actual_amount=float(order.actual_amount),
            address_snapshot=order.address_snapshot,
            remark=order.remark,
            paid_at=order.paid_at,
            created_at=order.created_at,
            items=[OrderItemResponse.model_validate(i) for i in db_items],
        )

    @staticmethod
    async def cancel_order(db: AsyncSession, user_id: int, order_id: int) -> OrderResponse:
        result = await db.execute(
            select(Order).where(Order.id == order_id, Order.user_id == user_id).with_for_update()
        )
        order = result.scalar_one_or_none()
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="订单不存在")

        if order.status not in ("pending_payment", "pending_shipment"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="当前状态不可取消")

        order.status = "cancelled"
        order.version += 1

        items_result = await db.execute(
            select(OrderItem).where(OrderItem.order_id == order.id)
        )
        for oi in items_result.scalars().all():
            await db.execute(
                update(Product)
                .where(Product.id == oi.product_id)
                .values(stock=Product.stock + oi.quantity)
            )

        await db.commit()
        await db.refresh(order)
        return await OrderService.get_order(db, user_id, order_id)

    @staticmethod
    async def confirm_order(db: AsyncSession, user_id: int, order_id: int) -> OrderResponse:
        result = await db.execute(
            select(Order).where(Order.id == order_id, Order.user_id == user_id).with_for_update()
        )
        order = result.scalar_one_or_none()
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="订单不存在")

        if order.status != "shipped":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="仅已发货订单可确认收货")

        order.status = "completed"
        order.version += 1
        await db.commit()
        await db.refresh(order)
        return await OrderService.get_order(db, user_id, order_id)
