from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from fastapi import HTTPException, status

from app.models.product import Product
from app.schemas.product import ProductResponse, ProductListResponse
from app.cache.cache_manager import CacheManager, PRODUCT_DETAIL_TTL, PRODUCT_LIST_TTL, HOT_PRODUCTS_TTL, NULL_CACHE_TTL


class ProductService:

    @staticmethod
    async def list_products(
        db: AsyncSession,
        page: int = 1,
        page_size: int = 20,
        category_id: int | None = None,
        keyword: str | None = None,
        sort: str | None = None,
    ) -> ProductListResponse:
        # 不缓存关键词搜索结果
        if keyword:
            return await ProductService._list_products_db(
                db, page, page_size, category_id, keyword, sort
            )

        cache_key = CacheManager.product_list_key(category_id, page, page_size, sort)

        async def factory():
            return await ProductService._list_products_db(
                db, page, page_size, category_id, keyword, sort
            )

        return await CacheManager.get_or_set(cache_key, PRODUCT_LIST_TTL, factory, NULL_CACHE_TTL)

    @staticmethod
    async def _list_products_db(
        db: AsyncSession, page: int, page_size: int,
        category_id: int | None, keyword: str | None, sort: str | None,
    ) -> ProductListResponse:
        query = select(Product).where(Product.status == "published")

        if category_id:
            query = query.where(Product.category_id == category_id)

        if keyword:
            query = query.where(
                or_(
                    Product.name.ilike(f"%{keyword}%"),
                    Product.description.ilike(f"%{keyword}%"),
                )
            )

        if sort == "price_asc":
            query = query.order_by(Product.price.asc())
        elif sort == "price_desc":
            query = query.order_by(Product.price.desc())
        elif sort == "sales":
            query = query.order_by(Product.sales_count.desc())
        elif sort == "newest":
            query = query.order_by(Product.created_at.desc(), Product.id.desc())
        else:
            query = query.order_by(Product.created_at.desc(), Product.id.desc())

        count_query = select(func.count()).select_from(query.subquery())
        total = (await db.execute(count_query)).scalar() or 0

        offset = (page - 1) * page_size
        query = query.offset(offset).limit(page_size)
        result = await db.execute(query)
        products = result.scalars().all()

        return ProductListResponse(
            items=[ProductResponse.model_validate(p) for p in products],
            total=total,
            page=page,
            page_size=page_size,
        )

    @staticmethod
    async def get_product(db: AsyncSession, product_id: int) -> ProductResponse:
        cache_key = CacheManager.product_detail_key(product_id)

        async def factory():
            result = await db.execute(
                select(Product).where(Product.id == product_id, Product.status == "published")
            )
            product = result.scalar_one_or_none()
            if not product:
                return None
            return ProductResponse.model_validate(product)

        product = await CacheManager.get_or_set(cache_key, PRODUCT_DETAIL_TTL, factory, NULL_CACHE_TTL)
        if product is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="商品不存在")
        return product

    @staticmethod
    async def get_hot_products(db: AsyncSession, limit: int = 10) -> list[ProductResponse]:
        cache_key = CacheManager.hot_products_key(limit)

        async def factory():
            result = await db.execute(
                select(Product)
                .where(Product.status == "published")
                .order_by(Product.sales_count.desc())
                .limit(limit)
            )
            products = result.scalars().all()
            return [ProductResponse.model_validate(p) for p in products]

        return await CacheManager.get_or_set(cache_key, HOT_PRODUCTS_TTL, factory)

    @staticmethod
    async def get_products_by_ids(db: AsyncSession, ids: list[int]) -> list[ProductResponse]:
        result = await db.execute(
            select(Product).where(Product.id.in_(ids), Product.status == "published")
        )
        products = result.scalars().all()
        id_order = {pid: i for i, pid in enumerate(ids)}
        products.sort(key=lambda p: id_order.get(p.id, 999))
        return [ProductResponse.model_validate(p) for p in products]
