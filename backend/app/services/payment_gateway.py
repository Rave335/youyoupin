import base64

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import load_pem_private_key, load_pem_public_key
from cryptography.exceptions import InvalidSignature


class PaymentGatewayUtil:
    """RSA签名/验签工具（支付宝RSA2 + 微信APIv3通用）"""

    @staticmethod
    def _load_private_key(pem_str: str):
        pem = pem_str.replace("\\n", "\n").strip()
        return load_pem_private_key(pem.encode(), password=None)

    @staticmethod
    def _load_public_key(pem_str: str):
        pem = pem_str.replace("\\n", "\n").strip()
        return load_pem_public_key(pem.encode())

    @staticmethod
    def rsa_sign(private_key_pem: str, content: str) -> str:
        key = PaymentGatewayUtil._load_private_key(private_key_pem)
        sig = key.sign(content.encode(), padding.PKCS1v15(), hashes.SHA256())
        return base64.b64encode(sig).decode()

    @staticmethod
    def rsa_verify(public_key_pem: str, content: str, signature: str) -> bool:
        key = PaymentGatewayUtil._load_public_key(public_key_pem)
        try:
            key.verify(
                base64.b64decode(signature),
                content.encode(),
                padding.PKCS1v15(),
                hashes.SHA256(),
            )
            return True
        except InvalidSignature:
            return False
