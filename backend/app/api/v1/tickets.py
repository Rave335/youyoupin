from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc
from pydantic import BaseModel

from app.database import get_db
from app.models.user import User
from app.models.ticket import SupportTicket
from app.api.v1.deps import get_current_user

router = APIRouter()


class TicketCreate(BaseModel):
    title: str
    content: str
    session_id: int | None = None


class TicketResponse(BaseModel):
    id: int
    title: str
    content: str
    status: str
    reply: str | None
    replied_at: str | None
    closed_at: str | None
    created_at: str


@router.post("", status_code=201)
async def create_ticket(
    data: TicketCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    ticket = SupportTicket(
        user_id=user.id,
        session_id=data.session_id,
        title=data.title,
        content=data.content,
    )
    db.add(ticket)
    await db.commit()
    await db.refresh(ticket)
    return {"id": ticket.id, "status": "created"}


@router.get("")
async def list_my_tickets(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    count_q = select(func.count(SupportTicket.id)).where(SupportTicket.user_id == user.id)
    total = (await db.execute(count_q)).scalar() or 0

    query = (
        select(SupportTicket)
        .where(SupportTicket.user_id == user.id)
        .order_by(desc(SupportTicket.created_at))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await db.execute(query)
    tickets = result.scalars().all()

    return {
        "items": [
            TicketResponse(
                id=t.id,
                title=t.title,
                content=t.content,
                status=t.status,
                reply=t.reply,
                replied_at=t.replied_at.isoformat() if t.replied_at else None,
                closed_at=t.closed_at.isoformat() if t.closed_at else None,
                created_at=t.created_at.isoformat(),
            )
            for t in tickets
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.put("/{ticket_id}/close")
async def close_ticket(
    ticket_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(SupportTicket).where(SupportTicket.id == ticket_id, SupportTicket.user_id == user.id)
    )
    ticket = result.scalar_one_or_none()
    if not ticket:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="工单不存在")
    ticket.status = "closed"
    await db.commit()
    return {"status": "closed"}
