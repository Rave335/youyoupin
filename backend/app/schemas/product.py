from pydantic import BaseModel


class ProductResponse(BaseModel):
    id: int
    category_id: int
    name: str
    slug: str
    description: str | None = None
    detail_html: str | None = None
    cover_image: str | None = None
    images: dict | None = None
    price: float
    discount_price: float | None = None
    stock: int
    sales_count: int
    rating: float = 0.0
    status: str

    model_config = {"from_attributes": True}


class ProductListResponse(BaseModel):
    items: list[ProductResponse]
    total: int
    page: int
    page_size: int


class CategoryResponse(BaseModel):
    id: int
    name: str
    parent_id: int | None = None
    sort_order: int
    children: list["CategoryResponse"] = []

    model_config = {"from_attributes": True}
