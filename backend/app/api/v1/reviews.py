from fastapi import APIRouter, Depends

from app.api.v1.deps import get_current_user

router = APIRouter()


@router.post("/{product_id}")
async def create_review(product_id: int, user=Depends(get_current_user)):
    pass
