from datetime import datetime

from pydantic import BaseModel, Field


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    content: str | None = Field(default=None, max_length=1000)


class ReviewResponse(BaseModel):
    id: int
    user_id: int
    product_id: int
    order_id: int | None = None
    rating: int
    content: str | None = None
    username: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
