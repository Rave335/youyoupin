import os
import time
from collections import defaultdict

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, max_requests: int | None = None, window: int | None = None):
        super().__init__(app)
        self.max_requests = max_requests if max_requests is not None else int(
            os.getenv("RATE_LIMIT_MAX_REQUESTS", "60")
        )
        self.window = window if window is not None else int(
            os.getenv("RATE_LIMIT_WINDOW", "60")
        )
        self.enabled = os.getenv("RATE_LIMIT_ENABLED", "true").lower() != "false"
        self.clients: dict[str, list[float]] = defaultdict(list)

    async def dispatch(self, request: Request, call_next):
        if not self.enabled:
            return await call_next(request)
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        self.clients[client_ip] = [t for t in self.clients[client_ip] if now - t < self.window]
        if len(self.clients[client_ip]) >= self.max_requests:
            return JSONResponse(status_code=429, content={"detail": "Too many requests"})
        self.clients[client_ip].append(now)
        return await call_next(request)
