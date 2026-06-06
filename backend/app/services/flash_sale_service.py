import random

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.product import Product
from app.cache.redis_client import get_redis

LOTTERY_WIN_RATE = 0.20          # 中签基础概率
WINNERS_MULTIPLIER = 3           # 中签名额 = 库存 × N
LOTTERY_KEY_TTL = 86400          # Redis key 过期时间 24h

ENTERED_KEY = "fs:lottery:entered:{pid}"
WINNERS_KEY = "fs:lottery:winners:{pid}"


async def get_flash_sale_products(db: AsyncSession, page: int = 1, page_size: int = 20) -> dict:
    """列出有折扣且库存>0的商品作为秒杀商品"""
    base = (
        select(Product)
        .where(
            Product.status == "published",
            Product.stock > 0,
            Product.discount_price.isnot(None),
            Product.discount_price < Product.price,
        )
        .order_by(Product.discount_price.asc())
    )

    count_q = select(func.count()).select_from(base.subquery())
    total = (await db.execute(count_q)).scalar() or 0

    offset = (page - 1) * page_size
    result = await db.execute(base.offset(offset).limit(page_size))
    return {
        "items": result.scalars().all(),
        "total": total,
        "page": page,
        "page_size": page_size,
    }


async def enter_lottery(user_id: int, product_id: int) -> dict:
    """用户参与秒杀抽签，返回是否中签"""
    r = await get_redis()
    if r is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="抽签服务暂不可用，请稍后重试",
        )

    entered_key = ENTERED_KEY.format(pid=product_id)
    winners_key = WINNERS_KEY.format(pid=product_id)
    uid = str(user_id)

    # 检查是否已参与
    already = await r.sismember(entered_key, uid)
    if already:
        won = await r.sismember(winners_key, uid)
        return {"entered": True, "won": won, "already_entered": True}

    # 标记已参与
    await r.sadd(entered_key, uid)
    await r.expire(entered_key, LOTTERY_KEY_TTL)

    # 计算中签名额上限
    current_winners = await r.scard(winners_key)
    max_winners = max(current_winners + 1, 50)  # 至少 50 名额兜底
    # 防止无限制增长
    if max_winners > 500:
        max_winners = 500

    # 随机抽签
    won = random.random() < LOTTERY_WIN_RATE and current_winners < max_winners
    if won:
        await r.sadd(winners_key, uid)
        await r.expire(winners_key, LOTTERY_KEY_TTL)

    return {"entered": True, "won": won, "total_entered": await r.scard(entered_key)}


async def get_lottery_status(user_id: int, product_id: int) -> dict:
    """查询用户抽签状态"""
    r = await get_redis()
    if r is None:
        return {"entered": False, "won": False}

    uid = str(user_id)
    entered = await r.sismember(ENTERED_KEY.format(pid=product_id), uid)
    if not entered:
        return {"entered": False, "won": False}

    won = await r.sismember(WINNERS_KEY.format(pid=product_id), uid)
    total_entered = await r.scard(ENTERED_KEY.format(pid=product_id))
    total_winners = await r.scard(WINNERS_KEY.format(pid=product_id))
    return {
        "entered": True,
        "won": won,
        "total_entered": total_entered,
        "total_winners": total_winners,
    }
