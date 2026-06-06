"""Redis ZSET 热卖排行榜服务。"""
from app.cache.redis_client import get_redis
from app.utils.logger import logger

HOT_RANKING_KEY = "product:hot_ranking"


class HotRankingService:
    """热卖排名，用 Redis ZSET 按 sales_count 排序。"""

    @staticmethod
    async def get_top(limit: int = 10) -> list[tuple[int, float]]:
        """取 top N 热卖商品。返回 [(product_id, score), ...]，score 降序。"""
        r = await get_redis()
        if r is None:
            return []
        results = await r.zrevrange(HOT_RANKING_KEY, 0, limit - 1, withscores=True)
        return [(int(member), score) for member, score in results]

    @staticmethod
    async def update_score(product_id: int, score: float):
        """更新单个商品的排名分数（增量）。"""
        r = await get_redis()
        if r is None:
            return
        await r.zadd(HOT_RANKING_KEY, {str(product_id): score})

    @staticmethod
    async def incr_score(product_id: int, delta: int = 1):
        """递增商品排名分数。"""
        r = await get_redis()
        if r is None:
            return
        await r.zincrby(HOT_RANKING_KEY, delta, str(product_id))

    @staticmethod
    async def init_from_db():
        """从 MySQL product 表批量初始化 ZSET（启动/定时同步用）。"""
        from app.database import _get_sessionmaker
        from sqlalchemy import select
        from app.models.product import Product

        r = await get_redis()
        if r is None:
            return

        maker = _get_sessionmaker()
        async with maker() as db:
            result = await db.execute(
                select(Product.id, Product.sales_count).where(Product.status == "published")
            )
            rows = result.all()

        if not rows:
            return

        mapping = {str(row[0]): float(row[1]) for row in rows}
        await r.delete(HOT_RANKING_KEY)
        await r.zadd(HOT_RANKING_KEY, mapping)
        logger.info(f"HotRanking initialized: {len(mapping)} products")
