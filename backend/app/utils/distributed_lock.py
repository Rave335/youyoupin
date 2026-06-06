import uuid
from contextlib import asynccontextmanager

from app.cache.redis_client import get_redis


class DistributedLock:
    """Redis 分布式锁 — SET NX EX，Lua 脚本安全释放"""

    @staticmethod
    def _lock_key(resource: str) -> str:
        return f"lock:{resource}"

    @staticmethod
    async def acquire(resource: str, ttl: int = 10, retry: int = 3, interval: float = 0.05) -> str | None:
        """获取锁，返回 token（释放时校验），失败返回 None"""
        r = await get_redis()
        if r is None:
            return None
        key = DistributedLock._lock_key(resource)
        token = uuid.uuid4().hex
        for _ in range(retry + 1):
            ok = await r.set(key, token, nx=True, ex=ttl)
            if ok:
                return token
            if retry > 0:
                await _async_sleep(interval)
        return None

    @staticmethod
    async def release(resource: str, token: str) -> bool:
        """Lua 脚本原子释放：只有 token 匹配才删除"""
        r = await get_redis()
        if r is None:
            return False
        key = DistributedLock._lock_key(resource)
        script = """
        if redis.call("GET", KEYS[1]) == ARGV[1] then
            return redis.call("DEL", KEYS[1])
        else
            return 0
        end
        """
        result = await r.eval(script, 1, key, token)
        return result == 1

    @staticmethod
    @asynccontextmanager
    async def lock(resource: str, ttl: int = 10):
        """上下文管理器，自动获取和释放锁"""
        token = await DistributedLock.acquire(resource, ttl)
        if token is None:
            from fastapi import HTTPException, status
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"商品 {resource} 抢购繁忙，请稍后重试",
            )
        try:
            yield
        finally:
            await DistributedLock.release(resource, token)


async def _async_sleep(seconds: float):
    """可中断的异步 sleep"""
    import asyncio
    await asyncio.sleep(seconds)
