import asyncio
import random

from app.cache.redis_client import get_redis
from app.config import settings
from app.services.sms_provider import (
    check_aliyun_sms_verify_code,
    send_aliyun_sms_verify_code,
)
from app.utils.logger import logger

CODE_TTL = settings.SMS_VALID_TIME
_store: dict[str, dict[str, str]] = {}


def _code_key(phone: str) -> str:
    return f"sms:code:{phone}"


def _mask_phone(phone: str) -> str:
    if len(phone) < 7:
        return phone
    return f"{phone[:3]}****{phone[-4:]}"


def _uses_aliyun_sms() -> bool:
    return settings.SMS_ENABLED and settings.SMS_PROVIDER.lower() == "aliyun"


async def _persist_code(phone: str, code: str) -> None:
    _store[phone] = {"code": code}
    redis = await get_redis()
    if redis:
        try:
            await redis.setex(_code_key(phone), CODE_TTL, code)
        except Exception:
            pass


async def generate_code(phone: str) -> str:
    code = f"{random.randint(100000, 999999)}"
    if _uses_aliyun_sms():
        await asyncio.to_thread(send_aliyun_sms_verify_code, phone, CODE_TTL)
        logger.info(f"[SMS] Sent verification code to {_mask_phone(phone)} via Aliyun PNVS")
        return ""

    await _persist_code(phone, code)
    logger.info(f"[SMS] Generated local verification code for {_mask_phone(phone)}")
    return code


async def verify_code(phone: str, code: str) -> bool:
    if _uses_aliyun_sms():
        return await asyncio.to_thread(check_aliyun_sms_verify_code, phone, code)

    redis = await get_redis()
    if redis:
        try:
            stored = await redis.get(_code_key(phone))
            if not stored or stored != code:
                return False
            await redis.delete(_code_key(phone))
            _store.pop(phone, None)
            return True
        except Exception:
            pass

    stored = _store.get(phone, {}).get("code")
    if not stored or stored != code:
        return False
    _store.pop(phone, None)
    return True
