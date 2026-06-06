from pydantic import BaseModel


class CartItemCreate(BaseModel):
    product_id: int
    sku_id: int | None = None
    quantity: int = 1


class CartItemUpdate(BaseModel):
    quantity: int


class CartItemResponse(BaseModel):
    id: int
    product_id: int
    sku_id: int | None = None
    product_name: str
    cover_image: str | None = None
    price: float
    discount_price: float | None = None
    quantity: int
    stock: int

    model_config = {"from_attributes": True}


class CartResponse(BaseModel):
    items: list[CartItemResponse]
    total_count: int
    total_amount: float
