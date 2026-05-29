import json
import random
from typing import Any

from app.cache.redis_client import get_redis

# TTL settings (seconds) with jitter to prevent cache avalanche
PRODUCT_DETAIL_TTL = 3600       # 1 hour
PRODUCT_LIST_TTL = 300          # 5 minutes
CATEGORY_TREE_TTL = 7200        # 2 hours
HOT_PRODUCTS_TTL = 600          # 10 minutes
NULL_CACHE_TTL = 60             # 1 minute for null values (anti-penetration)


def _jitter(ttl: int, pct: float = 0.3) -> int:
    """Add random jitter to TTL to prevent cache avalanche."""
    return int(ttl * (1 + random.random() * pct))


class CacheManager:

    @staticmethod
    async def get(key: str) -> Any | None:
        r = await get_redis()
        data = await r.get(key)
        if data is None:
            return None
        return json.loads(data)

    @staticmethod
    def _serialize(value: Any) -> Any:
        """Convert Pydantic models to dicts for JSON serialization."""
        if hasattr(value, 'model_dump'):
            return value.model_dump(mode='json')
        if isinstance(value, list):
            return [CacheManager._serialize(v) for v in value]
        if isinstance(value, dict):
            return {k: CacheManager._serialize(v) for k, v in value.items()}
        return value

    @staticmethod
    async def set(key: str, value: Any, ttl: int) -> None:
        r = await get_redis()
        data = CacheManager._serialize(value)
        await r.setex(key, _jitter(ttl), json.dumps(data, ensure_ascii=False))

    @staticmethod
    async def delete(key: str) -> None:
        r = await get_redis()
        await r.delete(key)

    @staticmethod
    async def delete_pattern(pattern: str) -> None:
        """Delete all keys matching a pattern."""
        r = await get_redis()
        cursor = 0
        while True:
            cursor, keys = await r.scan(cursor, match=pattern, count=100)
            if keys:
                await r.delete(*keys)
            if cursor == 0:
                break

    # === Product cache keys ===

    @staticmethod
    def product_detail_key(product_id: int) -> str:
        return f"product:detail:{product_id}"

    @staticmethod
    def product_list_key(category_id: int | None, page: int, page_size: int, sort: str | None) -> str:
        cat = category_id or "all"
        s = sort or "default"
        return f"product:list:c:{cat}:p:{page}:s:{s}:ps:{page_size}"

    @staticmethod
    def category_tree_key() -> str:
        return "category:tree"

    @staticmethod
    def hot_products_key(limit: int) -> str:
        return f"product:hot:{limit}"

    # === Cache-Aside helpers ===

    @staticmethod
    async def get_or_set(key: str, ttl: int, factory, null_ttl: int | None = None):
        """Cache-Aside read: check cache → call factory if miss → write cache → return."""
        cached = await CacheManager.get(key)
        if cached is not None:
            # Check for null marker (anti-penetration)
            if cached == "__NULL__":
                return None
            return cached

        # Cache miss — call factory
        result = await factory()

        # Write back (with null protection)
        if result is None or (isinstance(result, list) and len(result) == 0) or \
           (hasattr(result, 'items') and len(getattr(result, 'items', [])) == 0):
            if null_ttl is not None:
                await CacheManager.set(key, "__NULL__", null_ttl)
            return result

        await CacheManager.set(key, result, ttl)
        return result

    @staticmethod
    async def invalidate_product(product_id: int) -> None:
        """After updating a product, invalidate related caches."""
        r = await get_redis()
        # Delete product detail
        await r.delete(CacheManager.product_detail_key(product_id))
        # Delete all product list caches (they might contain this product)
        await CacheManager.delete_pattern("product:list:*")
        await CacheManager.delete_pattern("product:hot:*")
