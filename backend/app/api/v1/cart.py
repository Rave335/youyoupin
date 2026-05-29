from fastapi import APIRouter, Depends

from app.api.v1.deps import get_current_user

router = APIRouter(dependencies=[Depends(get_current_user)])


@router.get("")
async def get_cart():
    pass


@router.post("/items")
async def add_cart_item():
    pass


@router.put("/items/{item_id}")
async def update_cart_item(item_id: int):
    pass


@router.delete("/items/{item_id}")
async def remove_cart_item(item_id: int):
    pass
