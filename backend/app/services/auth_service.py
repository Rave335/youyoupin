from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status

from app.models.user import User
from app.schemas.user import UserRegister, EmailRegister, UserLogin, PhoneLogin, PhonePasswordLogin, UserUpdate, UserResponse, TokenResponse, SendSmsRequest
from app.services.sms_provider import SmsDeliveryError, SmsVerificationError
from app.utils.security import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from app.utils.sms import generate_code, verify_code


class AuthService:

    @staticmethod
    async def _ensure_sms_code_valid(phone: str, sms_code: str, invalid_message: str) -> None:
        try:
            is_valid = await verify_code(phone, sms_code)
        except SmsVerificationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="短信验证码校验失败，请稍后重试",
            ) from exc

        if not is_valid:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=invalid_message)

    @staticmethod
    async def register(db: AsyncSession, data: UserRegister) -> UserResponse:
        await AuthService._ensure_sms_code_valid(
            data.phone,
            data.sms_code,
            "短信验证码错误或已过期",
        )

        # 检查邮箱唯一性
        result = await db.execute(select(User).where(User.email == data.email))
        if result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="邮箱已注册")

        # 检查用户名唯一性
        result = await db.execute(select(User).where(User.username == data.username))
        if result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="用户名已被占用")

        user = User(
            username=data.username,
            email=data.email,
            phone=data.phone,
            password_hash=hash_password(data.password),
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return UserResponse.model_validate(user)

    @staticmethod
    async def send_sms(data: SendSmsRequest) -> dict:
        """发送短信验证码。"""
        try:
            await generate_code(data.phone)
        except SmsDeliveryError as exc:
            if exc.code in {"BUSINESS_LIMIT_CONTROL", "FREQUENCY_FAIL"}:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="短信发送过于频繁，请稍后重试",
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="短信发送失败，请稍后重试",
            ) from exc
        return {"status": "ok", "message": "验证码已发送"}

    @staticmethod
    async def register_by_email(db: AsyncSession, data: EmailRegister) -> UserResponse:
        result = await db.execute(select(User).where(User.email == data.email))
        if result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="邮箱已注册")
        result = await db.execute(select(User).where(User.username == data.username))
        if result.scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="用户名已被占用")

        user = User(
            username=data.username,
            email=data.email,
            password_hash=hash_password(data.password),
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        return UserResponse.model_validate(user)

    @staticmethod
    async def login(db: AsyncSession, data: UserLogin) -> TokenResponse:
        result = await db.execute(select(User).where(User.email == data.email))
        user = result.scalar_one_or_none()
        if not user or not verify_password(data.password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="邮箱或密码错误")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="账号已被禁用")

        return TokenResponse(
            access_token=create_access_token(user.id),
            refresh_token=create_refresh_token(user.id),
        )

    @staticmethod
    async def login_by_phone(db: AsyncSession, data: PhoneLogin) -> TokenResponse:
        await AuthService._ensure_sms_code_valid(
            data.phone,
            data.sms_code,
            "验证码错误或已过期",
        )

        result = await db.execute(select(User).where(User.phone == data.phone))
        user = result.scalar_one_or_none()

        # 新用户：手机号首次登录自动注册
        if not user:
            import uuid
            user = User(
                username=f"user_{uuid.uuid4().hex[:8]}",
                email=f"{uuid.uuid4().hex[:8]}@phone.user",
                phone=data.phone,
                password_hash=hash_password(uuid.uuid4().hex),
            )
            db.add(user)
            await db.commit()
            await db.refresh(user)

        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="账号已被禁用")

        return TokenResponse(
            access_token=create_access_token(user.id),
            refresh_token=create_refresh_token(user.id),
        )

    @staticmethod
    async def login_by_phone_password(db: AsyncSession, data: PhonePasswordLogin) -> TokenResponse:
        result = await db.execute(select(User).where(User.phone == data.phone))
        user = result.scalar_one_or_none()
        if not user or not verify_password(data.password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="手机号或密码错误")
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="账号已被禁用")
        return TokenResponse(
            access_token=create_access_token(user.id),
            refresh_token=create_refresh_token(user.id),
        )

    @staticmethod
    async def refresh_token(token_str: str) -> TokenResponse:
        try:
            payload = decode_token(token_str)
            if payload.get("type") != "refresh":
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="无效的刷新令牌")
            user_id = int(payload["sub"])
        except (JWTError, KeyError, ValueError):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="令牌无效或已过期")

        return TokenResponse(
            access_token=create_access_token(user_id),
            refresh_token=create_refresh_token(user_id),
        )

    @staticmethod
    async def get_me(db: AsyncSession, user_id: int) -> UserResponse:
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="用户不存在")
        return UserResponse.model_validate(user)

    @staticmethod
    async def update_me(db: AsyncSession, user_id: int, data: UserUpdate) -> UserResponse:
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="用户不存在")

        if data.username is not None:
            # 检查唯一性
            existing = await db.execute(
                select(User).where(User.username == data.username, User.id != user_id)
            )
            if existing.scalar_one_or_none():
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="用户名已被占用")
            user.username = data.username

        if data.phone is not None:
            user.phone = data.phone

        await db.commit()
        await db.refresh(user)
        return UserResponse.model_validate(user)

    @staticmethod
    async def change_password(db: AsyncSession, user_id: int, current_password: str, new_password: str):
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="用户不存在")
        if not verify_password(current_password, user.password_hash):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="当前密码不正确")
        if len(new_password) < 6:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="新密码至少 6 个字符")
        user.password_hash = hash_password(new_password)
        await db.commit()
