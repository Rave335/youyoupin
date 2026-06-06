from app.config import settings
import redis.asyncio as aioredis
from app.utils.logger import logger

redis_client: aioredis.Redis | None = None
_redis_unavailable = False


async def get_redis() -> aioredis.Redis | None:
    global redis_client, _redis_unavailable
    if _redis_unavailable:
        return None
    if redis_client is None:
        try:
            redis_client = aioredis.Redis(
                host=settings.REDIS_HOST,
                port=settings.REDIS_PORT,
                db=settings.REDIS_DB,
                decode_responses=True,
            )
            await redis_client.ping()
        except Exception:
            logger.warning("Redis 不可用，缓存功能已禁用")
            _redis_unavailable = True
            redis_client = None
            return None
    return redis_client
