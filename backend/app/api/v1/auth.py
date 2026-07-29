from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.user import UserRegister, EmailRegister, UserLogin, PhoneLogin, PhonePasswordLogin, UserUpdate, UserResponse, TokenResponse, RefreshToken, ChangePassword, SendSmsRequest
from app.services.auth_service import AuthService
from app.services.avatar_storage import AvatarValidationError, delete_avatar, save_avatar
from app.api.v1.deps import get_current_user
from app.models.user import User

router = APIRouter()


@router.post("/send-sms")
async def send_sms(data: SendSmsRequest):
    return await AuthService.send_sms(data)


@router.post("/register", response_model=UserResponse, status_code=201)
async def register(data: UserRegister, db: AsyncSession = Depends(get_db)):
    return await AuthService.register(db, data)


@router.post("/register/email", response_model=UserResponse, status_code=201)
async def register_by_email(data: EmailRegister, db: AsyncSession = Depends(get_db)):
    return await AuthService.register_by_email(db, data)


@router.post("/login", response_model=TokenResponse)
async def login(data: UserLogin, db: AsyncSession = Depends(get_db)):
    return await AuthService.login(db, data)


@router.post("/login/phone", response_model=TokenResponse)
async def login_by_phone(data: PhoneLogin, db: AsyncSession = Depends(get_db)):
    return await AuthService.login_by_phone(db, data)


@router.post("/login/phone-password", response_model=TokenResponse)
async def login_by_phone_password(data: PhonePasswordLogin, db: AsyncSession = Depends(get_db)):
    return await AuthService.login_by_phone_password(db, data)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(data: RefreshToken):
    return await AuthService.refresh_token(data.refresh_token)


@router.get("/me", response_model=UserResponse)
async def get_me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AuthService.get_me(db, current_user.id)


@router.put("/me", response_model=UserResponse)
async def update_me(
    data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AuthService.update_me(db, current_user.id, data)


@router.post("/me/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        avatar_url = await save_avatar(current_user.id, file)
    except AvatarValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    finally:
        await file.close()

    previous_avatar = current_user.avatar_url
    current_user.avatar_url = avatar_url
    try:
        await db.commit()
        await db.refresh(current_user)
    except Exception:
        await db.rollback()
        delete_avatar(avatar_url)
        raise

    delete_avatar(previous_avatar)
    return UserResponse.model_validate(current_user)


@router.delete("/me/avatar", response_model=UserResponse)
async def remove_avatar(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    previous_avatar = current_user.avatar_url
    current_user.avatar_url = None
    await db.commit()
    await db.refresh(current_user)
    delete_avatar(previous_avatar)
    return UserResponse.model_validate(current_user)


@router.post("/change-password", status_code=200)
async def change_password(
    data: ChangePassword,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await AuthService.change_password(db, current_user.id, data.current_password, data.new_password)
    return {"status": "ok"}
