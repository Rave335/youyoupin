import json
import math
from functools import lru_cache
from uuid import uuid4

from app.config import settings


class SmsDeliveryError(RuntimeError):
    def __init__(self, message: str, *, code: str | None = None):
        super().__init__(message)
        self.code = code


class SmsVerificationError(RuntimeError):
    def __init__(self, message: str, *, code: str | None = None):
        super().__init__(message)
        self.code = code


@lru_cache(maxsize=1)
def _load_sdk():
    try:
        from alibabacloud_dypnsapi20170525.client import Client as DypnsapiClient
        from alibabacloud_dypnsapi20170525 import models as dypns_models
        from alibabacloud_tea_openapi import models as open_api_models
    except ImportError as exc:
        raise SmsDeliveryError("Aliyun PNVS SDK is not installed") from exc

    return DypnsapiClient, dypns_models, open_api_models


@lru_cache(maxsize=1)
def _get_client():
    DypnsapiClient, _, open_api_models = _load_sdk()
    config = open_api_models.Config(
        access_key_id=settings.SMS_ACCESS_KEY_ID,
        access_key_secret=settings.SMS_ACCESS_KEY_SECRET,
        endpoint="dypnsapi.aliyuncs.com",
    )
    return DypnsapiClient(config)


def _template_payload(valid_seconds: int) -> str:
    valid_minutes = max(1, math.ceil(valid_seconds / 60))
    return json.dumps(
        {"code": "##code##", "min": str(valid_minutes)},
        ensure_ascii=False,
        separators=(",", ":"),
    )


def _ensure_success(response, error_cls: type[RuntimeError]):
    body = getattr(response, "body", response)
    response_code = getattr(body, "code", None)
    response_message = getattr(body, "message", None) or "Aliyun PNVS request failed"
    response_success = bool(getattr(body, "success", False))
    if response_code != "OK" or not response_success:
        raise error_cls(response_message, code=response_code)
    return body


def send_aliyun_sms_verify_code(phone: str, valid_seconds: int) -> None:
    _, dypns_models, _ = _load_sdk()
    client = _get_client()

    request_kwargs = {
        "phone_number": phone,
        "sign_name": settings.SMS_SIGN_NAME,
        "template_code": settings.SMS_TEMPLATE_CODE,
        "template_param": _template_payload(valid_seconds),
        "out_id": f"sms-{uuid4().hex[:20]}",
        "code_length": settings.SMS_CODE_LENGTH,
        "code_type": 1,
        "valid_time": valid_seconds,
        "interval": settings.SMS_INTERVAL,
        "return_verify_code": False,
    }
    if settings.SMS_COUNTRY_CODE:
        request_kwargs["country_code"] = settings.SMS_COUNTRY_CODE
    if settings.SMS_SCHEME_NAME:
        request_kwargs["scheme_name"] = settings.SMS_SCHEME_NAME

    request = dypns_models.SendSmsVerifyCodeRequest(**request_kwargs)
    try:
        response = client.send_sms_verify_code(request)
    except Exception as exc:
        code_value = getattr(exc, "code", None)
        message = getattr(exc, "message", None) or str(exc)
        raise SmsDeliveryError(message, code=code_value) from exc

    _ensure_success(response, SmsDeliveryError)


def check_aliyun_sms_verify_code(phone: str, verify_code: str) -> bool:
    _, dypns_models, _ = _load_sdk()
    client = _get_client()

    request_kwargs = {
        "phone_number": phone,
        "verify_code": verify_code,
    }
    if settings.SMS_COUNTRY_CODE:
        request_kwargs["country_code"] = settings.SMS_COUNTRY_CODE
    if settings.SMS_SCHEME_NAME:
        request_kwargs["scheme_name"] = settings.SMS_SCHEME_NAME

    request = dypns_models.CheckSmsVerifyCodeRequest(**request_kwargs)
    try:
        response = client.check_sms_verify_code(request)
    except Exception as exc:
        code_value = getattr(exc, "code", None)
        message = getattr(exc, "message", None) or str(exc)
        raise SmsVerificationError(message, code=code_value) from exc

    body = _ensure_success(response, SmsVerificationError)
    model = getattr(body, "model", None)
    return str(getattr(model, "verify_result", "")).upper() == "PASS"
