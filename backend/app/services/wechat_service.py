import json
import uuid
import time as _time
from datetime import datetime, timezone

import httpx
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import settings
from app.services.payment_gateway import PaymentGatewayUtil
from app.utils.logger import logger


class WechatPayService:
    """微信支付 APIv3 扫码支付 (Native Pay)"""

    BASE_URL = "https://api.mch.weixin.qq.com"

    @staticmethod
    def _build_authorization(method: str, path: str, body: str) -> str:
        nonce = uuid.uuid4().hex[:32]
        timestamp = str(int(_time.time()))
        message = f"{method}\n{path}\n{timestamp}\n{nonce}\n{body}\n"

        signature = PaymentGatewayUtil.rsa_sign(settings.WECHAT_PRIVATE_KEY, message)

        return (
            f'WECHATPAY2-SHA256-RSA2048 '
            f'mchid="{settings.WECHAT_MCH_ID}",'
            f'nonce_str="{nonce}",'
            f'signature="{signature}",'
            f'timestamp="{timestamp}",'
            f'serial_no="{settings.WECHAT_SERIAL_NO}"'
        )

    @staticmethod
    async def create_native_payment(
        out_trade_no: str,
        amount: float,
        description: str,
        expires_at: datetime | None = None,
    ) -> dict:
        """POST /v3/pay/transactions/native 获取二维码链接"""
        path = "/v3/pay/transactions/native"
        payload = {
            "appid": settings.WECHAT_APP_ID,
            "mchid": settings.WECHAT_MCH_ID,
            "description": description[:127],
            "out_trade_no": out_trade_no,
            "notify_url": settings.WECHAT_NOTIFY_URL,
            "amount": {
                "total": int(amount * 100),
                "currency": "CNY",
            },
        }
        if expires_at is not None:
            payload["time_expire"] = expires_at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        body = json.dumps(payload, ensure_ascii=False)

        auth = WechatPayService._build_authorization("POST", path, body)
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Authorization": auth,
            "User-Agent": "ecommerce-platform/1.0",
        }

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{WechatPayService.BASE_URL}{path}",
                content=body,
                headers=headers,
            )

        if resp.status_code != 200:
            logger.error(f"WeChat native payment error: {resp.status_code} {resp.text}")
            raise Exception(f"WeChat Pay error: {resp.text}")

        data = resp.json()
        logger.info(f"WeChat native payment created: out_trade_no={out_trade_no}")
        return {"code_url": data["code_url"]}

    @staticmethod
    def verify_notify(headers: dict, body: str) -> tuple[bool, dict | None]:
        """验证微信支付回调：验签 + AES-GCM解密"""
        wechatpay_sig = headers.get("wechatpay-signature")
        wechatpay_ts = headers.get("wechatpay-timestamp")
        wechatpay_nonce = headers.get("wechatpay-nonce")

        if not all([wechatpay_sig, wechatpay_ts, wechatpay_nonce]):
            return False, None

        message = f"{wechatpay_ts}\n{wechatpay_nonce}\n{body}\n"
        if not PaymentGatewayUtil.rsa_verify(
            settings.WECHAT_PLATFORM_PUBLIC_KEY, message, wechatpay_sig
        ):
            logger.error("WeChat notify signature verification FAILED")
            return False, None

        notify_data = json.loads(body)
        resource = notify_data.get("resource", {})
        ciphertext = resource.get("ciphertext")
        nonce = resource.get("nonce")
        associated_data = resource.get("associated_data", "")

        if not ciphertext or not nonce:
            return False, None

        try:
            aesgcm = AESGCM(bytes.fromhex(settings.WECHAT_API_V3_KEY))
            plaintext = aesgcm.decrypt(
                bytes.fromhex(nonce),
                bytes.fromhex(ciphertext),
                associated_data.encode(),
            )
            decrypted = json.loads(plaintext.decode())
            return True, decrypted
        except Exception as e:
            logger.error(f"WeChat notify decrypt error: {e}")
            return False, None

    @staticmethod
    async def query_order(out_trade_no: str) -> dict | None:
        """GET /v3/pay/transactions/out-trade-no/{out_trade_no} 查单"""
        full_path = f"/v3/pay/transactions/out-trade-no/{out_trade_no}?mchid={settings.WECHAT_MCH_ID}"

        auth = WechatPayService._build_authorization("GET", full_path, "")
        headers = {
            "Accept": "application/json",
            "Authorization": auth,
            "User-Agent": "ecommerce-platform/1.0",
        }

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{WechatPayService.BASE_URL}{full_path}",
                headers=headers,
            )

        if resp.status_code == 404:
            return None
        if resp.status_code != 200:
            logger.error(f"WeChat query error: {resp.status_code} {resp.text}")
            return None

        return resp.json()
