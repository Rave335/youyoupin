from datetime import datetime

from pydantic import BaseModel, field_validator


class OrderCreate(BaseModel):
    address_snapshot: dict
    remark: str | None = None

    @field_validator("address_snapshot")
    @classmethod
    def address_not_empty(cls, v: dict) -> dict:
        if not v.get("name") or not v.get("phone") or not v.get("address"):
            raise ValueError("收货人、电话、地址不能为空")
        return v


class OrderItemResponse(BaseModel):
    id: int
    product_id: int
    sku_id: int | None = None
    sku_specs: dict | None = None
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
    paid_at: datetime | None = None
    tracking_number: str | None = None
    carrier: str | None = None
    shipped_at: datetime | None = None
    created_at: datetime
    items: list[OrderItemResponse] = []

    model_config = {"from_attributes": True}
