from datetime import datetime

from pydantic import BaseModel


class PaymentCreate(BaseModel):
    order_id: int
    method: str  # alipay / wechat / mock


class PaymentCreateResponse(BaseModel):
    type: str  # alipay / wechat / mock
    payment_no: str
    pay_url: str | None = None
    qr_code: str | None = None
    expires_at: datetime | None = None


class PaymentStatusResponse(BaseModel):
    payment_no: str
    status: str  # pending / paid / failed / expired


class PaymentResponse(BaseModel):
    id: int
    payment_no: str
    order_id: int
    amount: float
    method: str
    status: str
    out_trade_no: str | None = None
    paid_at: datetime | None = None
    expires_at: datetime | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
