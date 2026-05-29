from fastapi import APIRouter, Depends

from app.api.v1.deps import get_current_user

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.post("")
async def create_payment():
    pass


@router.post("/callback")
async def payment_callback():
    pass


@router.get("/{payment_id}")
async def get_payment(payment_id: int):
    pass
