import json

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db, async_session_factory as _make_session
from app.api.v1.deps import get_current_user, get_optional_user
from app.models.user import User
from app.schemas.chat import (
    ChatMessageRequest,
    ChatSessionResponse,
    ChatMessageResponse,
    FAQItem,
    FeedbackRequest,
)
from app.services.chat_service import ChatService
from app.utils.logger import logger

router = APIRouter()
ws_router = APIRouter()


# ── HTTP 端点 ──────────────────────────────────────────────

@router.post("/sessions", response_model=ChatSessionResponse, status_code=201)
async def create_session(
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    return await ChatService.create_session(db, user_id=user.id if user else None)


@router.get("/sessions/{session_id}/messages", response_model=list[ChatMessageResponse])
async def get_session_messages(
    session_id: int,
    db: AsyncSession = Depends(get_db),
):
    return await ChatService.get_history(db, session_id)


@router.post("/messages")
async def send_message(
    data: ChatMessageRequest,
    db: AsyncSession = Depends(get_db),
    user: User | None = Depends(get_optional_user),
):
    """SSE 流式发送消息（保留兼容）。"""
    return StreamingResponse(
        ChatService.send_message(
            db, data.session_id, data.content,
            user_id=user.id if user else None,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/faq", response_model=list[FAQItem])
async def get_faq():
    return await ChatService.get_faq()


@router.post("/feedback", status_code=200)
async def submit_feedback(
    data: FeedbackRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await ChatService.submit_feedback(db, data.message_id, data.rating)


# ── WebSocket 端点 ──────────────────────────────────────────

@ws_router.websocket("/ws/chat/{session_id}")
async def ws_chat(websocket: WebSocket, session_id: int):
    """WebSocket 长连接聊天。

    客户端发送:
      {"type": "message", "content": "..."}
      {"type": "ping"}

    服务端推送:
      {"type": "intent", "intent": "..."}
      {"type": "token", "token": "..."}
      {"type": "done"}
      {"type": "error", "message": "..."}
      {"type": "pong"}
    """
    await websocket.accept()
    logger.info(f"WebSocket connected: session={session_id}")

    # 从 token 参数或 header 提取 user_id（可选）
    token = websocket.query_params.get("token")
    user_id: int | None = None
    if token:
        try:
            from app.utils.security import decode_token
            payload = decode_token(token)
            user_id = int(payload["sub"])
        except Exception:
            pass

    async def send_json(msg_type: str, data: dict):
        try:
            await websocket.send_json({"type": msg_type, **data})
        except Exception:
            pass

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                await send_json("error", {"message": "消息格式错误"})
                continue

            msg_type = msg.get("type", "")

            if msg_type == "ping":
                await send_json("pong", {})

            elif msg_type == "message":
                content = msg.get("content", "").strip()
                if not content:
                    continue
                logger.info(f"WS message received: session={session_id} content={content[:80]}")
                # 每个 WebSocket 消息使用独立的 db session
                async with _make_session() as db:
                    await ChatService.handle_ws_message(
                        db, session_id, content, send_json, user_id=user_id,
                    )

            elif msg_type == "auth":
                # 运行时更新 token
                new_token = msg.get("token", "")
                if new_token:
                    try:
                        from app.utils.security import decode_token
                        payload = decode_token(new_token)
                        user_id = int(payload["sub"])
                        await send_json("auth_ok", {"user_id": user_id})
                    except Exception:
                        await send_json("error", {"message": "Token 无效"})

            else:
                await send_json("error", {"message": f"未知消息类型: {msg_type}"})

    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected: session={session_id}")
    except Exception as e:
        logger.error(f"WebSocket error session={session_id}: {e}")
        try:
            await websocket.close()
        except Exception:
            pass
