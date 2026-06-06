import json
import re
import uuid
from typing import AsyncGenerator, Callable, Awaitable

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.chat import ChatSession, ChatMessage
from app.ai_engine.intent import IntentClassifier
from app.ai_engine.rag_chain import RAGChain
from app.ai_engine.tools import AITools
from app.ai_engine.vector_store import VectorStoreService
from app.config import settings
from app.utils.logger import logger

# 消息发送回调: async def send(type: str, data: dict)
SendFunc = Callable[[str, dict], Awaitable[None]]


class ChatService:
    intent_classifier = IntentClassifier()
    rag_chain = RAGChain()
    vector_store = VectorStoreService()

    # ------------------------------------------------------------------
    # 会话管理
    # ------------------------------------------------------------------
    @staticmethod
    async def create_session(db: AsyncSession, user_id: int | None = None) -> dict:
        session = ChatSession(
            user_id=user_id,
            session_key=uuid.uuid4().hex[:16],
            status="active",
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)
        return {
            "id": session.id,
            "session_key": session.session_key,
            "status": session.status,
            "created_at": session.created_at.isoformat(),
        }

    @staticmethod
    async def get_history(db: AsyncSession, session_id: int) -> list[dict]:
        result = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.asc())
        )
        messages = result.scalars().all()
        return [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "intent": m.intent,
                "created_at": m.created_at.isoformat(),
            }
            for m in messages
        ]

    # ------------------------------------------------------------------
    # WebSocket 消息处理（新增）
    # ------------------------------------------------------------------
    @staticmethod
    async def handle_ws_message(
        db: AsyncSession,
        session_id: int,
        content: str,
        send: SendFunc,
        user_id: int | None = None,
    ):
        """WebSocket 模式下处理一条用户消息，通过 send() 回调推送 JSON。"""
        session = await db.get(ChatSession, session_id)
        if not session:
            await send("error", {"message": "会话不存在"})
            return

        # 保存用户消息
        user_msg = ChatMessage(session_id=session_id, role="user", content=content)
        db.add(user_msg)
        await db.commit()

        # 意图识别
        try:
            intent_result = await ChatService.intent_classifier.classify(content)
            intent = intent_result["intent"]
            logger.info(f"Chat intent: {intent} conf={intent_result['confidence']} msg={content[:50]}")
        except Exception as e:
            logger.error(f"Intent classify failed: {e}")
            await send("error", {"message": "AI 服务暂时不可用，请检查 LLM 配置。"})
            await send("done", {})
            return

        await send("intent", {"intent": intent})

        try:
            if intent == "order_query" and user_id is not None:
                await ChatService._ws_order_query(db, user_id, content, send)
            elif intent == "after_sale_query" and user_id is not None:
                await ChatService._ws_after_sale_query(db, user_id, session_id, send)
            elif intent == "human_handoff":
                await ChatService._ws_human_handoff(db, session_id, content, user_id, send)
            elif intent == "admin_request":
                await ChatService._ws_admin_request(send)
            elif intent in ("product_inquiry", "general_faq", "chitchat"):
                await ChatService._ws_rag(intent, content, session_id, db, send)
            else:
                await ChatService._ws_rag("chitchat", content, session_id, db, send)
        except Exception as e:
            logger.error(f"Chat error: {e}")
            await send("error", {"message": "抱歉，我遇到了一些问题，请稍后再试。"})
            await send("done", {})

    @staticmethod
    async def _ws_rag(
        intent: str, content: str, session_id: int, db: AsyncSession, send: SendFunc,
    ):
        collection_map = {
            "product_inquiry": f"{settings.CHROMA_COLLECTION}_product",
            "general_faq": f"{settings.CHROMA_COLLECTION}_faq",
            "chitchat": f"{settings.CHROMA_COLLECTION}_faq",
        }
        collection = collection_map.get(intent, settings.CHROMA_COLLECTION + "_faq")

        history_result = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.desc())
            .limit(6)
        )
        history_msgs = history_result.scalars().all()
        history = "\n".join(f"{m.role}: {m.content}" for m in reversed(history_msgs))

        full_response = ""
        async for chunk in ChatService.rag_chain.query(content, history, collection):
            full_response += chunk
            await send("token", {"token": chunk})

        ai_msg = ChatMessage(
            session_id=session_id, role="assistant", content=full_response, intent=intent,
        )
        db.add(ai_msg)
        await db.commit()
        await send("done", {})

    @staticmethod
    async def _ws_order_query(
        db: AsyncSession, user_id: int, content: str, send: SendFunc,
    ):
        if user_id is None:
            await send("token", {"token": "请先登录后再查询订单。"})
            await send("done", {})
            return

        order_match = re.search(r"ORD\d{14}[A-F0-9]{6}", content, re.IGNORECASE)
        if order_match:
            lookup_fn = AITools.build_lookup_order(db, user_id)
            result = await lookup_fn(order_match.group())
            await send("token", {"token": result})
            await send("done", {})
            return

        from app.models.order import Order
        result = await db.execute(
            select(Order)
            .where(Order.user_id == user_id)
            .order_by(Order.created_at.desc())
        )
        all_orders = result.scalars().all()

        if not all_orders:
            await send("token", {"token": "亲，您这边没有商品订单信息哦~ 可以去商城逛逛挑选喜欢的商品！"})
            await send("done", {})
            return

        pending = [o for o in all_orders if o.status == "pending_payment"]
        awaiting = [o for o in all_orders if o.status == "pending_shipment"]
        in_transit = [o for o in all_orders if o.status == "shipped"]
        done = [o for o in all_orders if o.status == "completed"]

        parts = [f"亲，您一共有 {len(all_orders)} 个订单，以下是最新动态："]

        if pending:
            parts.append(f"\n⏳ 待付款（{len(pending)} 单）")
            for o in pending[:5]:
                parts.append(f"  · {o.order_no}  ¥{o.actual_amount}  {o.created_at.strftime('%m-%d %H:%M')}")
            parts.append("  请尽快完成支付，超时未付订单会自动取消哦~")

        if awaiting:
            parts.append(f"\n📦 待发货（{len(awaiting)} 单）")
            for o in awaiting[:3]:
                parts.append(f"  · {o.order_no}  ¥{o.actual_amount}")
            parts.append("  商家正在为您备货，请耐心等待~")

        if in_transit:
            parts.append(f"\n🚚 运输中（{len(in_transit)} 单）")
            for o in in_transit[:3]:
                parts.append(f"  · {o.order_no}  ¥{o.actual_amount}")
            parts.append("  如需查看物流详情，请告诉我订单号~")

        if done and not pending and not awaiting and not in_transit:
            parts.append(f"\n✅ 已完成（{len(done)} 单）")
            parts.append("  所有订单都已完成，如有售后问题可以告诉我哦~")

        parts.append("\n如需查询具体订单详情，请提供订单号。")

        await send("token", {"token": "\n".join(parts)})
        await send("done", {})

    @staticmethod
    async def _ws_after_sale_query(
        db: AsyncSession, user_id: int, session_id: int, send: SendFunc,
    ):
        from app.models.after_sale import AfterSale
        from app.models.order import Order

        result = await db.execute(
            select(AfterSale)
            .where(AfterSale.user_id == user_id)
            .order_by(AfterSale.created_at.desc())
            .limit(10)
        )
        records = result.scalars().all()

        if not records:
            await send("token", {"token": "亲，您目前没有售后申请记录哦~ 如有需要退款或退货，可以在订单详情页点击「申请售后」。"})
            await send("done", {})
            return

        parts = [f"亲，您最近有 {len(records)} 条售后记录："]
        for r in records:
            ord_result = await db.execute(select(Order.order_no).where(Order.id == r.order_id))
            order_no = ord_result.scalar_one_or_none() or "未知订单"
            type_label = "仅退款" if r.type == "refund_only" else "退货退款"
            status_map = {
                "pending_review": "审核中",
                "approved": "已通过 ✅（已退款）",
                "rejected": "已拒绝",
                "cancelled": "已取消",
            }
            status_label = status_map.get(r.status, r.status)
            parts.append(f"  · {order_no} | {type_label} | ¥{r.refund_amount} | {status_label}")

        if any(r.status == "pending_review" for r in records):
            parts.append("\n有申请正在审核中，请耐心等待，通常 1-3 个工作日内处理。")
        parts.append("\n如需查看详情或取消申请，请在订单详情页操作~")

        await send("token", {"token": "\n".join(parts)})
        await send("done", {})

    @staticmethod
    async def _create_ticket(db: AsyncSession, session_id: int, content: str, user_id: int | None) -> int:
        from app.models.ticket import SupportTicket
        title = content[:80] if len(content) > 80 else content
        ticket = SupportTicket(
            user_id=user_id or 0,
            session_id=session_id,
            title=title,
            content=content,
            status="pending",
        )
        db.add(ticket)
        await db.commit()
        await db.refresh(ticket)
        logger.info(f"Support ticket #{ticket.id} created by user {user_id}")
        return ticket.id

    @staticmethod
    async def _ws_human_handoff(
        db: AsyncSession, session_id: int, content: str, user_id: int | None, send: SendFunc,
    ):
        ticket_id = await ChatService._create_ticket(db, session_id, content, user_id)
        await send("token", {"token": "正在为您转接人工客服，请稍候..."})
        await send("token", {"token": f"已为您创建工单（#{ticket_id}），人工客服将在工作时间内（9:00-22:00）尽快回复您。"})
        await send("done", {})

    @staticmethod
    async def _ws_admin_request(send: SendFunc):
        await send("token", {"token": "抱歉，我没有权限执行此操作。修改商品价格、库存、删除订单等属于后台管理功能，需要管理员账号在管理后台操作。如果您需要其他帮助，请随时告诉我。"})
        await send("done", {})

    # ------------------------------------------------------------------
    # SSE 消息处理（保留兼容）
    # ------------------------------------------------------------------
    @staticmethod
    async def send_message(
        db: AsyncSession,
        session_id: int,
        content: str,
        user_id: int | None = None,
    ) -> AsyncGenerator[str, None]:
        """流式发送消息，yield SSE 事件字符串。"""
        session = await db.get(ChatSession, session_id)
        if not session:
            yield f"data: {json.dumps({'error': '会话不存在'})}\n\n"
            return

        user_msg = ChatMessage(session_id=session_id, role="user", content=content)
        db.add(user_msg)
        await db.commit()

        try:
            intent_result = await ChatService.intent_classifier.classify(content)
            intent = intent_result["intent"]
            logger.info(f"Chat intent: {intent} conf={intent_result['confidence']} msg={content[:50]}")
        except Exception as e:
            logger.error(f"Intent classify failed: {e}")
            yield ChatService._sse_event({"token": "抱歉，AI 服务暂时不可用，请稍后再试。", "done": True})
            return

        try:
            if intent == "order_query" and user_id is not None:
                async for chunk in ChatService._handle_order_query(db, user_id, content):
                    yield chunk
            elif intent == "after_sale_query" and user_id is not None:
                async for chunk in ChatService._handle_after_sale_query(db, user_id):
                    yield chunk
            elif intent == "human_handoff":
                ticket_id = await ChatService._create_ticket(db, session_id, content, user_id)
                yield ChatService._sse_event({"token": "正在为您转接人工客服，请稍候..."})
                yield ChatService._sse_event({"token": f"已为您创建工单（#{ticket_id}），人工客服将在工作时间内（9:00-22:00）尽快回复您。", "intent": intent, "done": True})
            elif intent == "admin_request":
                yield ChatService._sse_event({"token": "抱歉，我没有权限执行此操作。修改商品价格、库存、删除订单等属于后台管理功能，需要管理员账号在管理后台操作。如果您需要其他帮助，请随时告诉我。", "intent": intent, "done": True})
            elif intent in ("product_inquiry", "general_faq", "chitchat"):
                async for chunk in ChatService._handle_rag(intent, content, session_id, db):
                    yield chunk
            else:
                async for chunk in ChatService._handle_rag("chitchat", content, session_id, db):
                    yield chunk
        except Exception as e:
            logger.error(f"Chat error: {e}")
            yield ChatService._sse_event({"token": "抱歉，我遇到了一些问题，请稍后再试。", "done": True})

    @staticmethod
    async def _handle_rag(
        intent: str, content: str, session_id: int, db: AsyncSession
    ) -> AsyncGenerator[str, None]:
        collection_map = {
            "product_inquiry": f"{settings.CHROMA_COLLECTION}_product",
            "general_faq": f"{settings.CHROMA_COLLECTION}_faq",
            "chitchat": f"{settings.CHROMA_COLLECTION}_faq",
        }
        collection = collection_map.get(intent, settings.CHROMA_COLLECTION + "_faq")

        history_result = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.desc())
            .limit(6)
        )
        history_msgs = history_result.scalars().all()
        history = "\n".join(f"{m.role}: {m.content}" for m in reversed(history_msgs))

        full_response = ""
        yield ChatService._sse_event({"intent": intent})

        async for chunk in ChatService.rag_chain.query(content, history, collection):
            full_response += chunk
            yield ChatService._sse_event({"token": chunk})

        ai_msg = ChatMessage(
            session_id=session_id, role="assistant", content=full_response, intent=intent,
        )
        db.add(ai_msg)
        await db.commit()
        yield ChatService._sse_event({"done": True})

    @staticmethod
    async def _handle_order_query(
        db: AsyncSession, user_id: int, content: str
    ) -> AsyncGenerator[str, None]:
        yield ChatService._sse_event({"intent": "order_query"})

        order_match = re.search(r"ORD\d{14}[A-F0-9]{6}", content, re.IGNORECASE)
        if order_match:
            lookup_fn = AITools.build_lookup_order(db, user_id)
            result = await lookup_fn(order_match.group())
            yield ChatService._sse_event({"token": result, "done": True})
            return

        from app.models.order import Order
        result = await db.execute(
            select(Order)
            .where(Order.user_id == user_id)
            .order_by(Order.created_at.desc())
        )
        all_orders = result.scalars().all()

        if not all_orders:
            yield ChatService._sse_event({"token": "亲，您这边没有商品订单信息哦~ 可以去商城逛逛挑选喜欢的商品！", "done": True})
            return

        pending = [o for o in all_orders if o.status == "pending_payment"]
        awaiting = [o for o in all_orders if o.status == "pending_shipment"]
        in_transit = [o for o in all_orders if o.status == "shipped"]
        done = [o for o in all_orders if o.status == "completed"]

        parts = [f"亲，您一共有 {len(all_orders)} 个订单，以下是最新动态："]

        if pending:
            parts.append(f"\n⏳ 待付款（{len(pending)} 单）")
            for o in pending[:5]:
                parts.append(f"  · {o.order_no}  ¥{o.actual_amount}  {o.created_at.strftime('%m-%d %H:%M')}")
            parts.append("  请尽快完成支付，超时未付订单会自动取消哦~")

        if awaiting:
            parts.append(f"\n📦 待发货（{len(awaiting)} 单）")
            for o in awaiting[:3]:
                parts.append(f"  · {o.order_no}  ¥{o.actual_amount}")
            parts.append("  商家正在为您备货，请耐心等待~")

        if in_transit:
            parts.append(f"\n🚚 运输中（{len(in_transit)} 单）")
            for o in in_transit[:3]:
                parts.append(f"  · {o.order_no}  ¥{o.actual_amount}")
            parts.append("  如需查看物流详情，请告诉我订单号~")

        if done and not pending and not awaiting and not in_transit:
            parts.append(f"\n✅ 已完成（{len(done)} 单）")
            parts.append("  所有订单都已完成，如有售后问题可以告诉我哦~")

        parts.append("\n如需查询具体订单详情，请提供订单号。")

        yield ChatService._sse_event({"token": "\n".join(parts), "done": True})

    @staticmethod
    async def _handle_after_sale_query(
        db: AsyncSession, user_id: int
    ) -> AsyncGenerator[str, None]:
        from app.models.after_sale import AfterSale
        from app.models.order import Order

        yield ChatService._sse_event({"intent": "after_sale_query"})

        result = await db.execute(
            select(AfterSale)
            .where(AfterSale.user_id == user_id)
            .order_by(AfterSale.created_at.desc())
            .limit(10)
        )
        records = result.scalars().all()

        if not records:
            yield ChatService._sse_event({"token": "亲，您目前没有售后申请记录哦~ 如有需要退款或退货，可以在订单详情页点击「申请售后」。", "done": True})
            return

        parts = [f"亲，您最近有 {len(records)} 条售后记录："]
        for r in records:
            ord_result = await db.execute(select(Order.order_no).where(Order.id == r.order_id))
            order_no = ord_result.scalar_one_or_none() or "未知订单"
            type_label = "仅退款" if r.type == "refund_only" else "退货退款"
            status_map = {
                "pending_review": "审核中",
                "approved": "已通过 ✅（已退款）",
                "rejected": "已拒绝",
                "cancelled": "已取消",
            }
            status_label = status_map.get(r.status, r.status)
            parts.append(f"  · {order_no} | {type_label} | ¥{r.refund_amount} | {status_label}")

        if any(r.status == "pending_review" for r in records):
            parts.append("\n有申请正在审核中，请耐心等待，通常 1-3 个工作日内处理。")
        parts.append("\n如需查看详情或取消申请，请在订单详情页操作~")

        yield ChatService._sse_event({"token": "\n".join(parts), "done": True})

    # ------------------------------------------------------------------
    # FAQ
    # ------------------------------------------------------------------
    @staticmethod
    async def get_faq() -> list[dict]:
        faqs = ChatService.vector_store.search(
            f"{settings.CHROMA_COLLECTION}_faq",
            [0.0] * 1024,
            top_k=10,
        )
        if not faqs:
            return [
                {"question": "如何联系人工客服？", "answer": "在对话框输入“转人工”，或拨打客服热线 400-XXX-XXXX（9:00-22:00）。"},
            ]
        return [
            {"question": d.get("metadata", {}).get("title", ""), "answer": d.get("document", "")[:200]}
            for d in faqs
        ]

    # ------------------------------------------------------------------
    # 反馈
    # ------------------------------------------------------------------
    @staticmethod
    async def submit_feedback(db: AsyncSession, message_id: int, rating: int) -> dict:
        msg = await db.get(ChatMessage, message_id)
        if not msg:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="消息不存在")
        msg.token_count = rating
        await db.commit()
        return {"status": "ok"}

    # ------------------------------------------------------------------
    # SSE 工具
    # ------------------------------------------------------------------
    @staticmethod
    def _sse_event(data: dict) -> str:
        return f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
