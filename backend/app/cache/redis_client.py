from app.config import settings
import redis.asyncio as aioredis


redis_client: aioredis.Redis | None = None


async def get_redis():
    global redis_client
    if redis_client is None:
        redis_client = aioredis.Redis(
            host=settings.REDIS_HOST,
            port=settings.REDIS_PORT,
            db=settings.REDIS_DB,
            decode_responses=True,
        )
    return redis_client
