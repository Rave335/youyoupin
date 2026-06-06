from datetime import datetime

from pydantic import BaseModel


class AfterSaleCreate(BaseModel):
    order_id: int
    type: str  # refund_only / return_refund
    reason: str
    description: str | None = None


class AfterSaleResponse(BaseModel):
    id: int
    order_id: int
    user_id: int
    type: str
    reason: str
    description: str | None = None
    status: str
    refund_amount: float
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
