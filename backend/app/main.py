from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.api.v1 import auth, products, categories, cart, orders, payments, reviews, chat, addresses, admin, tickets, flash_sale, favorites, browsing_history, after_sales
from app.middleware.cors import setup_cors
from app.middleware.rate_limit import RateLimitMiddleware
from app.middleware.security_headers import SecurityHeadersMiddleware
from app.utils.logger import logger


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.validate_runtime()
    # 启动：初始化热卖排行榜 ZSET
    try:
        from app.cache.hot_ranking import HotRankingService
        await HotRankingService.init_from_db()
    except Exception as e:
        logger.warning(f"HotRanking init skipped: {e}")
    yield
    # 关闭


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

setup_cors(app)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)
uploads_dir = Path(__file__).resolve().parent / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

# API v1 路由
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(products.router, prefix="/api/v1/products", tags=["Products"])
app.include_router(categories.router, prefix="/api/v1/categories", tags=["Categories"])
app.include_router(cart.router, prefix="/api/v1/cart", tags=["Cart"])
app.include_router(orders.router, prefix="/api/v1/orders", tags=["Orders"])
app.include_router(payments.router, prefix="/api/v1/payments", tags=["Payments"])
app.include_router(payments.public_router, prefix="/api/v1/payments", tags=["PaymentCallbacks"])
app.include_router(reviews.router, prefix="/api/v1/reviews", tags=["Reviews"])
app.include_router(chat.router, prefix="/api/v1/chat", tags=["Chat"])
app.include_router(chat.ws_router, prefix="/api/v1")
app.include_router(addresses.router, prefix="/api/v1/addresses", tags=["Addresses"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(tickets.router, prefix="/api/v1/tickets", tags=["Tickets"])
app.include_router(flash_sale.router, prefix="/api/v1/flash-sale", tags=["FlashSale"])
app.include_router(favorites.router, prefix="/api/v1", tags=["Favorites"])
app.include_router(browsing_history.router, prefix="/api/v1", tags=["BrowsingHistory"])
app.include_router(after_sales.router, prefix="/api/v1/after-sales", tags=["AfterSales"])


@app.get("/health")
async def health_check():
    return {"status": "ok"}
