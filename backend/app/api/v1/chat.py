from fastapi import APIRouter, Depends

from app.api.v1.deps import get_current_user

router = APIRouter()


@router.post("/sessions")
async def create_session(user=Depends(get_current_user)):
    pass


@router.get("/sessions/{session_id}/messages")
async def get_session_messages(session_id: int):
    pass


@router.post("/messages")
async def send_message():
    pass


@router.get("/faq")
async def get_faq():
    pass


@router.post("/feedback")
async def send_feedback():
    pass
