from datetime import datetime

from pydantic import BaseModel


class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    product_name: str
    cover_image: str | None = None
    unit_price: float
    quantity: int
    subtotal: float

    model_config = {"from_attributes": True}


class OrderResponse(BaseModel):
    id: int
    order_no: str
    status: str
    total_amount: float
    discount_amount: float
    actual_amount: float
    address_snapshot: dict
    remark: str | None = None
    created_at: datetime
    items: list[OrderItemResponse] = []

    model_config = {"from_attributes": True}


class OrderCreate(BaseModel):
    address_id: int
    remark: str | None = None
