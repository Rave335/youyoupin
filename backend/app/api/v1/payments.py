from fastapi import APIRouter, Depends, Request
from fastapi.responses import PlainTextResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.v1.deps import get_current_user
from app.models.user import User
from app.schemas.payment import PaymentCreate, PaymentCreateResponse, PaymentStatusResponse
from app.services.payment_service import PaymentService

# 需认证的路由
router = APIRouter(dependencies=[Depends(get_current_user)])

# 公开回调路由（支付宝/微信服务器调用，不需要JWT）
public_router = APIRouter()


@router.post("", response_model=PaymentCreateResponse, status_code=201)
async def create_payment(
    data: PaymentCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await PaymentService.create_payment(db, user.id, data)


@router.get("/{payment_no}/status", response_model=PaymentStatusResponse)
async def get_payment_status(
    payment_no: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return await PaymentService.get_payment_status(db, user.id, payment_no)


@public_router.api_route("/alipay/return", methods=["GET", "POST"])
async def alipay_return(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    params = dict(request.query_params)
    if request.method == "POST" and not params:
        form_data = await request.form()
        params = dict(form_data)
    return await PaymentService.handle_alipay_return(db, params)


@public_router.post("/alipay/notify")
async def alipay_notify(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    form_data = await request.form()
    params = dict(form_data)
    result = await PaymentService.handle_alipay_notify(db, params)
    return PlainTextResponse(content=result)


@public_router.post("/wechat/notify")
async def wechat_notify(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    headers = dict(request.headers)
    body = await request.body()
    return await PaymentService.handle_wechat_notify(db, headers, body.decode("utf-8"))


@public_router.post("/mock/callback")
async def mock_payment_callback(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    data = await request.json()
    return await PaymentService.handle_mock_callback(db, data)
