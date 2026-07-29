import time
from collections import defaultdict

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from app.cache.redis_client import get_redis
from app.config import settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, max_requests: int | None = None, window: int | None = None):
        super().__init__(app)
        self.max_requests = max_requests if max_requests is not None else settings.RATE_LIMIT_MAX_REQUESTS
        self.window = window if window is not None else settings.RATE_LIMIT_WINDOW
        self.enabled = settings.RATE_LIMIT_ENABLED
        self.clients: dict[str, list[float]] = defaultdict(list)

    @staticmethod
    def _client_key(request: Request) -> str:
        forwarded_for = request.headers.get("x-forwarded-for", "")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        return request.client.host if request.client else "unknown"

    async def _allow_request_redis(self, client_key: str) -> bool | None:
        redis = await get_redis()
        if redis is None:
            return None

        bucket = int(time.time() // self.window)
        redis_key = f"rate_limit:{client_key}:{bucket}"
        try:
            current = await redis.incr(redis_key)
            if current == 1:
                await redis.expire(redis_key, self.window + 1)
            return current <= self.max_requests
        except Exception:
            # A cached Redis client may become stale after a restart or loop change.
            return None

    def _allow_request_memory(self, client_key: str, now: float) -> bool:
        self.clients[client_key] = [t for t in self.clients[client_key] if now - t < self.window]
        if len(self.clients[client_key]) >= self.max_requests:
            return False
        self.clients[client_key].append(now)
        return True

    async def dispatch(self, request: Request, call_next):
        if not self.enabled or request.method == "OPTIONS" or request.url.path == "/health":
            return await call_next(request)

        client_key = self._client_key(request)
        now = time.time()

        allowed = await self._allow_request_redis(client_key)
        if allowed is None:
            allowed = self._allow_request_memory(client_key, now)

        if not allowed:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests"},
                headers={"Retry-After": str(self.window)},
            )

        return await call_next(request)
