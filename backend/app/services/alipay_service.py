import json
from datetime import datetime, timezone, timedelta
from urllib.parse import urlencode, quote

import httpx

from app.config import settings
from app.services.payment_gateway import PaymentGatewayUtil
from app.utils.logger import logger

CST = timezone(timedelta(hours=8))  # 支付宝要求商户本地时区(Asia/Shanghai UTC+8)


class AlipayService:
    """支付宝电脑网站支付 (Page Pay)"""

    METHOD = "alipay.trade.page.pay"

    @staticmethod
    async def create_page_pay(
        out_trade_no: str, amount: float, subject: str, timeout_minutes: int = 30
    ) -> dict:
        """构建签名参数，返回支付宝支付页面URL"""
        biz_content_obj = {
            "out_trade_no": out_trade_no,
            "product_code": "FAST_INSTANT_TRADE_PAY",
            "total_amount": f"{amount:.2f}",
            "subject": subject,
        }
        if timeout_minutes > 0:
            biz_content_obj["timeout_express"] = f"{timeout_minutes}m"
        biz_content = json.dumps(biz_content_obj, ensure_ascii=False)

        params = {
            "app_id": settings.ALIPAY_APP_ID,
            "method": AlipayService.METHOD,
            "charset": "utf-8",
            "sign_type": "RSA2",
            "timestamp": datetime.now(CST).strftime("%Y-%m-%d %H:%M:%S"),
            "version": "1.0",
            "notify_url": settings.ALIPAY_NOTIFY_URL,
            "return_url": settings.ALIPAY_RETURN_URL,
            "biz_content": biz_content,
        }

        sorted_items = sorted((k, v) for k, v in params.items() if v is not None)
        sign_str = "&".join(f"{k}={v}" for k, v in sorted_items)
        signature = PaymentGatewayUtil.rsa_sign(settings.ALIPAY_MERCHANT_PRIVATE_KEY, sign_str)
        params["sign"] = signature

        query_string = urlencode(params, quote_via=quote)
        pay_url = f"{settings.ALIPAY_GATEWAY_URL}?{query_string}"

        logger.info(f"Alipay page pay created: out_trade_no={out_trade_no}, amount={amount}")
        return {"pay_url": pay_url}

    @staticmethod
    def verify_signature(params: dict) -> bool:
        """验证支付宝回调签名（同步return + 异步notify 通用）"""
        sign = params.pop("sign", None)
        params.pop("sign_type", None)
        if not sign:
            return False

        # 筛除 sign 和 sign_type，按字母序排列
        sorted_items = sorted(
            (k, v) for k, v in params.items() if v is not None
        )
        sign_str = "&".join(f"{k}={v}" for k, v in sorted_items)
        return PaymentGatewayUtil.rsa_verify(settings.ALIPAY_PUBLIC_KEY, sign_str, sign)

    @staticmethod
    async def query_order(out_trade_no: str) -> dict | None:
        """主动查单 - 调用 alipay.trade.query"""
        biz_content = json.dumps({"out_trade_no": out_trade_no}, ensure_ascii=False)
        params = {
            "app_id": settings.ALIPAY_APP_ID,
            "method": "alipay.trade.query",
            "charset": "utf-8",
            "sign_type": "RSA2",
            "timestamp": datetime.now(CST).strftime("%Y-%m-%d %H:%M:%S"),
            "version": "1.0",
            "biz_content": biz_content,
        }
        sorted_items = sorted((k, v) for k, v in params.items() if v is not None)
        sign_str = "&".join(f"{k}={v}" for k, v in sorted_items)
        params["sign"] = PaymentGatewayUtil.rsa_sign(settings.ALIPAY_MERCHANT_PRIVATE_KEY, sign_str)

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                settings.ALIPAY_GATEWAY_URL,
                data=params,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
        if resp.status_code != 200:
            logger.error(f"Alipay query error: {resp.status_code} {resp.text}")
            return None

        # 支付宝返回的是 JSON 格式的响应
        data = resp.json()
        response = data.get("alipay_trade_query_response", {})
        if response.get("code") != "10000":
            return None
        return response
