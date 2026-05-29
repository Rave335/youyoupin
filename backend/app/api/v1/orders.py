from fastapi import APIRouter, Depends

from app.api.v1.deps import get_current_user

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.post("")
async def create_order():
    pass


@router.get("")
async def list_orders():
    pass


@router.get("/{order_id}")
async def get_order(order_id: int):
    pass


@router.post("/{order_id}/cancel")
async def cancel_order(order_id: int):
    pass


@router.post("/{order_id}/confirm")
async def confirm_order(order_id: int):
    pass
