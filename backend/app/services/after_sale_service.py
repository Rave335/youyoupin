from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func

from app.models.after_sale import AfterSale
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.payment import Payment
from app.schemas.after_sale import AfterSaleCreate, AfterSaleResponse


class AfterSaleService:

    @staticmethod
    async def create(db: AsyncSession, user_id: int, data: AfterSaleCreate) -> AfterSaleResponse:
        result = await db.execute(
            select(Order).where(Order.id == data.order_id, Order.user_id == user_id)
        )
        order = result.scalar_one_or_none()
        if not order:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="订单不存在")

        if order.status not in ("shipped", "completed"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="仅已发货或已完成的订单可申请售后",
            )

        if data.type not in ("refund_only", "return_refund"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="售后类型无效，可选: refund_only / return_refund",
            )

        if not data.reason.strip():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="请填写售后原因")

        # 检查是否已有进行中的售后申请
        existing = await db.execute(
            select(AfterSale).where(
                AfterSale.order_id == data.order_id,
                AfterSale.status.in_(["pending_review", "approved"]),
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="该订单已有进行中的售后申请",
            )

        after_sale = AfterSale(
            order_id=data.order_id,
            user_id=user_id,
            type=data.type,
            reason=data.reason.strip(),
            description=data.description.strip() if data.description else None,
            status="pending_review",
            refund_amount=float(order.actual_amount),
        )
        db.add(after_sale)
        await db.commit()
        await db.refresh(after_sale)
        return AfterSaleResponse.model_validate(after_sale)

    @staticmethod
    async def list_by_user(
        db: AsyncSession, user_id: int, page: int = 1, page_size: int = 10
    ) -> dict:
        base = select(AfterSale).where(AfterSale.user_id == user_id)
        count_q = select(func.count()).select_from(base.subquery())
        total = (await db.execute(count_q)).scalar() or 0

        offset = (page - 1) * page_size
        result = await db.execute(
            base.order_by(AfterSale.created_at.desc()).offset(offset).limit(page_size)
        )
        items = result.scalars().all()

        return {
            "items": [AfterSaleResponse.model_validate(i) for i in items],
            "total": total,
            "page": page,
            "page_size": page_size,
        }

    @staticmethod
    async def get(db: AsyncSession, user_id: int, after_sale_id: int) -> AfterSaleResponse:
        result = await db.execute(
            select(AfterSale).where(AfterSale.id == after_sale_id, AfterSale.user_id == user_id)
        )
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="售后申请不存在")
        return AfterSaleResponse.model_validate(item)

    @staticmethod
    async def cancel(db: AsyncSession, user_id: int, after_sale_id: int) -> AfterSaleResponse:
        result = await db.execute(
            select(AfterSale).where(AfterSale.id == after_sale_id, AfterSale.user_id == user_id)
        )
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="售后申请不存在")

        if item.status != "pending_review":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="仅审核中的申请可取消")

        item.status = "cancelled"
        await db.commit()
        await db.refresh(item)
        return AfterSaleResponse.model_validate(item)

    @staticmethod
    async def approve(db: AsyncSession, after_sale_id: int) -> AfterSaleResponse:
        """管理员审核通过：退款 + 恢复库存"""
        result = await db.execute(select(AfterSale).where(AfterSale.id == after_sale_id))
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="售后申请不存在")

        if item.status != "pending_review":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="仅审核中的申请可操作")

        # 1. 更新售后状态
        item.status = "approved"

        # 2. 更新支付状态为退款
        pay_result = await db.execute(select(Payment).where(Payment.order_id == item.order_id))
        payment = pay_result.scalar_one_or_none()
        if payment and payment.status == "paid":
            payment.status = "refunded"

        # 3. 更新订单状态
        order_result = await db.execute(select(Order).where(Order.id == item.order_id))
        order = order_result.scalar_one_or_none()
        if order:
            order.status = "refunded"

        # 4. 恢复库存
        items_result = await db.execute(
            select(OrderItem).where(OrderItem.order_id == item.order_id)
        )
        for oi in items_result.scalars().all():
            await db.execute(
                update(Product)
                .where(Product.id == oi.product_id)
                .values(stock=Product.stock + oi.quantity)
            )

        await db.commit()
        await db.refresh(item)
        return AfterSaleResponse.model_validate(item)

    @staticmethod
    async def reject(db: AsyncSession, after_sale_id: int) -> AfterSaleResponse:
        """管理员拒绝售后"""
        result = await db.execute(select(AfterSale).where(AfterSale.id == after_sale_id))
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="售后申请不存在")

        if item.status != "pending_review":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="仅审核中的申请可操作")

        item.status = "rejected"
        await db.commit()
        await db.refresh(item)
        return AfterSaleResponse.model_validate(item)

    @staticmethod
    async def list_all(
        db: AsyncSession, page: int = 1, page_size: int = 10, status_filter: str | None = None
    ) -> dict:
        """管理员查看所有售后申请"""
        base = select(AfterSale)
        count_q = select(func.count()).select_from(AfterSale)
        if status_filter:
            base = base.where(AfterSale.status == status_filter)
            count_q = count_q.where(AfterSale.status == status_filter)

        total = (await db.execute(count_q)).scalar() or 0
        offset = (page - 1) * page_size
        result = await db.execute(
            base.order_by(AfterSale.created_at.desc()).offset(offset).limit(page_size)
        )
        items = result.scalars().all()

        # 关联订单号
        enriched = []
        for i in items:
            ord_result = await db.execute(select(Order.order_no).where(Order.id == i.order_id))
            order_no = ord_result.scalar_one_or_none()
            d = AfterSaleResponse.model_validate(i).model_dump()
            d["order_no"] = order_no
            enriched.append(d)

        return {
            "items": enriched,
            "total": total,
            "page": page,
            "page_size": page_size,
        }
