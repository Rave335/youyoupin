from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    APP_NAME: str = "E-Commerce Platform"
    APP_VERSION: str = "0.1.0"
    APP_ENV: str = "development"
    DEBUG: bool = False

    # 数据库
    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str = "root"
    DB_NAME: str = "ecommerce"
    DATABASE_URL: str = ""

    # Redis 缓存
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0

    # CORS / Rate Limit
    CORS_ALLOW_ORIGINS: str = (
        "http://localhost:5173,"
        "http://127.0.0.1:5173,"
        "http://localhost:3000,"
        "http://127.0.0.1:3000"
    )
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_MAX_REQUESTS: int = 60
    RATE_LIMIT_WINDOW: int = 60

    # RabbitMQ 消息队列
    RABBITMQ_HOST: str = "localhost"
    RABBITMQ_PORT: int = 5672
    RABBITMQ_USER: str = "guest"
    RABBITMQ_PASS: str = "guest"

    # JWT 认证
    JWT_SECRET_KEY: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # AI 大模型
    LLM_PROVIDER: str = "deepseek"  # "ollama" | "deepseek"

    # Ollama（本地）
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "qwen2.5:7b"
    EMBEDDING_MODEL: str = "bge-m3"

    # DeepSeek API（在线）
    DEEPSEEK_API_KEY: str = ""  # 在 .env 中填写 sk-xxx
    DEEPSEEK_BASE_URL: str = "https://api.deepseek.com"
    DEEPSEEK_MODEL: str = "deepseek-chat"  # deepseek-chat / deepseek-reasoner

    # SMS (Aliyun PNVS)
    SMS_ENABLED: bool = False
    SMS_PROVIDER: str = "aliyun"
    SMS_ACCESS_KEY_ID: str = ""
    SMS_ACCESS_KEY_SECRET: str = ""
    SMS_SIGN_NAME: str = ""
    SMS_TEMPLATE_CODE: str = ""
    SMS_REGION: str = "cn-hangzhou"
    SMS_SCHEME_NAME: str = ""
    SMS_COUNTRY_CODE: str = "86"
    SMS_CODE_LENGTH: int = 6
    SMS_INTERVAL: int = 60
    SMS_VALID_TIME: int = 300

    # ---- 支付宝（电脑网站支付） ----
    ALIPAY_APP_ID: str = ""
    ALIPAY_MERCHANT_PRIVATE_KEY: str = ""
    ALIPAY_PUBLIC_KEY: str = ""
    ALIPAY_GATEWAY_URL: str = "https://openapi.alipay.com/gateway.do"
    ALIPAY_NOTIFY_URL: str = ""
    ALIPAY_RETURN_URL: str = ""

    # ---- 微信支付 APIv3（扫码支付） ----
    WECHAT_APP_ID: str = ""
    WECHAT_MCH_ID: str = ""
    WECHAT_API_V3_KEY: str = ""
    WECHAT_SERIAL_NO: str = ""
    WECHAT_PRIVATE_KEY: str = ""
    WECHAT_PLATFORM_PUBLIC_KEY: str = ""
    WECHAT_NOTIFY_URL: str = ""

    # Chroma 向量数据库
    CHROMA_HOST: str = "localhost"
    CHROMA_PORT: int = 8001
    CHROMA_PERSIST_DIR: str = "./data/chroma"
    CHROMA_COLLECTION: str = "ecommerce_kb"

    @property
    def db_url(self) -> str:
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return (
            f"mysql+aiomysql://{self.DB_USER}:{self.DB_PASSWORD}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"

    @property
    def cors_allow_origins(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ALLOW_ORIGINS.split(",") if origin.strip()]

    def validate_runtime(self) -> None:
        if not self.is_production:
            return

        errors: list[str] = []
        if self.DEBUG:
            errors.append("生产环境必须关闭 DEBUG")
        if self.JWT_SECRET_KEY == "change-me-in-production" or len(self.JWT_SECRET_KEY) < 32:
            errors.append("生产环境必须设置强 JWT_SECRET_KEY（至少 32 位）")
        if not self.DATABASE_URL and self.DB_PASSWORD == "root":
            errors.append("生产环境不能继续使用默认数据库密码")
        if self.RABBITMQ_USER == "guest" and self.RABBITMQ_PASS == "guest":
            errors.append("生产环境不能继续使用默认 RabbitMQ 凭据")
        if self.LLM_PROVIDER == "deepseek" and not self.DEEPSEEK_API_KEY:
            errors.append("LLM_PROVIDER=deepseek 时必须配置 DEEPSEEK_API_KEY")

        if self.SMS_ENABLED:
            if self.SMS_PROVIDER.lower() != "aliyun":
                errors.append("SMS_PROVIDER currently only supports aliyun")
            missing_sms_fields = [
                field_name
                for field_name in (
                    "SMS_ACCESS_KEY_ID",
                    "SMS_ACCESS_KEY_SECRET",
                    "SMS_SIGN_NAME",
                    "SMS_TEMPLATE_CODE",
                )
                if not getattr(self, field_name)
            ]
            if missing_sms_fields:
                errors.append(
                    "SMS_ENABLED=true requires: " + ", ".join(missing_sms_fields)
                )

        if errors:
            raise RuntimeError("生产配置校验失败：" + "；".join(errors))

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
