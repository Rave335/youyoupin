import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.cache.hot_ranking import HotRankingService
from app.models.order import Order, OrderItem
from app.models.payment import Payment
from app.schemas.payment import PaymentCreate, PaymentCreateResponse, PaymentStatusResponse
from app.services.alipay_service import AlipayService
from app.services.wechat_service import WechatPayService
from app.utils.logger import logger

PAYMENT_EXPIRE_MINUTES = 30


class PaymentService:
    """支付门面 - 路由到支付宝/微信，含并发锁保护"""

    @staticmethod
    def _generate_payment_no() -> str:
        ts = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        return f"PAY{ts}{uuid.uuid4().hex[:6].upper()}"

    @staticmethod
    def _generate_out_trade_no() -> str:
        ts = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        return f"TRADE{ts}{uuid.uuid4().hex[:4].upper()}"

    # ------------------------------------------------------------------
    # 创建支付
    # ------------------------------------------------------------------
    @staticmethod
    async def create_payment(
        db: AsyncSession, user_id: int, data: PaymentCreate
    ) -> PaymentCreateResponse:
        """创建/重试支付，FOR UPDATE行锁防并发"""
        result = await db.execute(
            select(Order)
            .where(Order.id == data.order_id, Order.user_id == user_id)
            .with_for_update()
        )
        order = result.scalar_one_or_none()
        if not order:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="订单不存在"
            )

        if order.status != "pending_payment":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="该订单当前状态不可支付",
            )

        out_trade_no = PaymentService._generate_out_trade_no()
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=PAYMENT_EXPIRE_MINUTES)

        # 查已有支付单（UniqueConstraint保障最多一条）
        existing_result = await db.execute(
            select(Payment).where(Payment.order_id == data.order_id)
        )
        existing = existing_result.scalar_one_or_none()

        if existing:
            if existing.status == "paid":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST, detail="该订单已支付"
                )
            # 重试：更新已有记录
            existing.method = data.method
            existing.out_trade_no = out_trade_no
            existing.status = "pending"
            existing.amount = float(order.actual_amount)
            existing.expires_at = expires_at
            payment = existing
        else:
            payment = Payment(
                order_id=data.order_id,
                payment_no=PaymentService._generate_payment_no(),
                amount=float(order.actual_amount),
                method=data.method,
                status="pending",
                out_trade_no=out_trade_no,
                expires_at=expires_at,
            )
            db.add(payment)

        await db.commit()
        await db.refresh(payment)

        subject = f"订单-{order.order_no}"

        if data.method == "alipay":
            gateway_result = await AlipayService.create_page_pay(
                out_trade_no=out_trade_no,
                amount=float(order.actual_amount),
                subject=subject,
                timeout_minutes=PAYMENT_EXPIRE_MINUTES,
            )
            return PaymentCreateResponse(
                type="alipay",
                payment_no=payment.payment_no,
                pay_url=gateway_result["pay_url"],
                expires_at=payment.expires_at,
            )

        if data.method == "wechat":
            gateway_result = await WechatPayService.create_native_payment(
                out_trade_no=out_trade_no,
                amount=float(order.actual_amount),
                description=subject,
                expires_at=payment.expires_at,
            )
            return PaymentCreateResponse(
                type="wechat",
                payment_no=payment.payment_no,
                qr_code=gateway_result["code_url"],
                expires_at=payment.expires_at,
            )

        if data.method == "mock":
            return PaymentCreateResponse(
                type="mock",
                payment_no=payment.payment_no,
                pay_url=f"/mock-pay/{payment.payment_no}",
                expires_at=payment.expires_at,
            )

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="不支持的支付方式"
        )

    # ------------------------------------------------------------------
    # 查询支付状态（前端轮询用）
    # ------------------------------------------------------------------
    @staticmethod
    async def get_payment_status(
        db: AsyncSession, user_id: int, payment_no: str
    ) -> PaymentStatusResponse:
        result = await db.execute(
            select(Payment)
            .join(Order, Payment.order_id == Order.id)
            .where(Payment.payment_no == payment_no, Order.user_id == user_id)
        )
        payment = result.scalar_one_or_none()
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="支付单不存在"
            )
        return PaymentStatusResponse(
            payment_no=payment.payment_no,
            status=payment.status,
        )

    # ------------------------------------------------------------------
    # 支付宝同步回调
    # ------------------------------------------------------------------
    @staticmethod
    async def handle_alipay_return(db: AsyncSession, params: dict) -> dict:
        """支付宝同步return：只验签+查状态，不修改数据"""
        if not AlipayService.verify_signature(params.copy()):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="签名验证失败"
            )

        out_trade_no = params.get("out_trade_no")
        result = await db.execute(
            select(Payment).where(Payment.out_trade_no == out_trade_no)
        )
        payment = result.scalar_one_or_none()

        return {
            "out_trade_no": out_trade_no,
            "payment_no": payment.payment_no if payment else None,
            "status": payment.status if payment else "unknown",
        }

    # ------------------------------------------------------------------
    # 支付宝异步通知（权威）
    # ------------------------------------------------------------------
    @staticmethod
    async def handle_alipay_notify(db: AsyncSession, params: dict) -> str:
        """支付宝异步POST通知：验签 → 查支付单 → 乐观锁更新"""
        if not AlipayService.verify_signature(params.copy()):
            logger.error("Alipay notify signature FAILED")
            return "fail"

        out_trade_no = params.get("out_trade_no")
        trade_status = params.get("trade_status")

        if trade_status != "TRADE_SUCCESS":
            logger.info(f"Alipay notify non-success: trade_status={trade_status}")
            return "success"

        result = await db.execute(
            select(Payment).where(Payment.out_trade_no == out_trade_no)
        )
        payment = result.scalar_one_or_none()
        if not payment:
            logger.error(f"Alipay notify: payment not found out_trade_no={out_trade_no}")
            return "fail"

        if payment.status == "paid":
            return "success"

        success = await PaymentService._mark_as_paid(db, payment, params)
        return "success" if success else "fail"

    # ------------------------------------------------------------------
    # 微信支付异步通知（权威）
    # ------------------------------------------------------------------
    @staticmethod
    async def handle_wechat_notify(
        db: AsyncSession, headers: dict, body: str
    ) -> dict:
        """微信异步POST通知：验签+解密 → 乐观锁更新"""
        is_valid, decrypted = WechatPayService.verify_notify(headers, body)
        if not is_valid or decrypted is None:
            return {"code": "FAIL", "message": "signature error"}

        out_trade_no = decrypted.get("out_trade_no")
        trade_state = decrypted.get("trade_state")

        if trade_state != "SUCCESS":
            logger.info(f"WeChat notify: trade_state={trade_state}")
            return {"code": "SUCCESS", "message": "OK"}

        result = await db.execute(
            select(Payment).where(Payment.out_trade_no == out_trade_no)
        )
        payment = result.scalar_one_or_none()
        if not payment:
            logger.error(f"WeChat notify: payment not found out_trade_no={out_trade_no}")
            return {"code": "FAIL", "message": "order not found"}

        if payment.status == "paid":
            return {"code": "SUCCESS", "message": "OK"}

        success = await PaymentService._mark_as_paid(db, payment, decrypted)
        return (
            {"code": "SUCCESS", "message": "OK"}
            if success
            else {"code": "FAIL", "message": "db error"}
        )

    # ------------------------------------------------------------------
    # 模拟支付回调（开发/测试用）
    # ------------------------------------------------------------------
    @staticmethod
    async def handle_mock_callback(db: AsyncSession, data: dict) -> dict:
        """模拟支付成功回调"""
        payment_no = data.get("payment_no")
        result = await db.execute(
            select(Payment).where(Payment.payment_no == payment_no)
        )
        payment = result.scalar_one_or_none()
        if not payment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="支付单不存在"
            )

        if payment.status == "paid":
            return {"status": "paid", "detail": "already paid"}

        mock_notify = {
            "out_trade_no": payment.out_trade_no,
            "trade_no": data.get("trade_no", "MOCK-TEST"),
            "total_amount": str(payment.amount),
        }
        success = await PaymentService._mark_as_paid(db, payment, mock_notify)
        if success:
            logger.bind(category="business").info(
                f"MOCK支付成功 | payment_no={payment_no}"
            )
            return {"status": "paid", "detail": "mock payment success"}
        return {"status": "failed", "detail": "db error"}

    # ------------------------------------------------------------------
    # 核心：乐观锁标记支付完成
    # ------------------------------------------------------------------
    @staticmethod
    async def _mark_as_paid(
        db: AsyncSession, payment: Payment, notify_data: dict
    ) -> bool:
        """乐观锁更新订单状态：version冲突则回滚"""
        order_result = await db.execute(
            select(Order).where(Order.id == payment.order_id)
        )
        order = order_result.scalar_one_or_none()
        if not order:
            logger.error(f"_mark_as_paid: order not found id={payment.order_id}")
            return False

        expected_version = order.version

        payment.status = "paid"
        payment.paid_at = datetime.now(timezone.utc)
        payment.notify_data = notify_data

        stmt = (
            update(Order)
            .where(Order.id == payment.order_id, Order.version == expected_version)
            .values(
                status="pending_shipment",
                paid_at=datetime.now(timezone.utc),
                version=Order.version + 1,
            )
        )
        result = await db.execute(stmt)

        if result.rowcount == 0:
            logger.error(
                f"Optimistic lock failure: order_id={payment.order_id}, "
                f"version={expected_version}"
            )
            await db.rollback()
            return False

        await db.commit()
        logger.info(
            f"Payment marked paid: payment_no={payment.payment_no}, "
            f"order_id={payment.order_id}"
        )

        # 更新热卖排行榜 ZSET 分数
        try:
            items_result = await db.execute(
                select(OrderItem.product_id, OrderItem.quantity).where(
                    OrderItem.order_id == payment.order_id
                )
            )
            for product_id, qty in items_result.all():
                await HotRankingService.incr_score(product_id, qty)
        except Exception:
            logger.exception("HotRanking incr failed, non-critical")

        return True
