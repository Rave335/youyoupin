"""短信验证码工具 — Redis 存储 + 控制台日志输出，生产环境对接短信网关。"""
import random
from app.cache.redis_client import get_redis
from app.utils.logger import logger

CODE_TTL = 300  # 5 分钟有效期


def _code_key(phone: str) -> str:
    return f"sms:code:{phone}"


async def generate_code(phone: str) -> str:
    code = f"{random.randint(100000, 999999)}"
    redis = await get_redis()
    if redis:
        await redis.setex(_code_key(phone), CODE_TTL, code)
    logger.info(f"[SMS] 验证码已发送至 {phone}：{code}")
    return code


async def verify_code(phone: str, code: str) -> bool:
    redis = await get_redis()
    if not redis:
        return False
    stored = await redis.get(_code_key(phone))
    if not stored:
        return False
    if stored != code:
        return False
    await redis.delete(_code_key(phone))
    return True
