from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from pydantic import BaseModel

from app.database import get_db
from app.models.user import User
from app.models.product import Product
from app.models.category import Category
from app.models.order import Order
from app.models.knowledge import KnowledgeDoc
from app.models.ticket import SupportTicket
from app.api.v1.deps import get_current_admin
from app.cache.cache_manager import CacheManager
from app.utils.logger import logger
from app.utils.security import hash_password
from app.schemas.user import CreateUserByAdmin, UpdateUserByAdmin

router = APIRouter()


# ── Pydantic schemas ──────────────────────────────────────

class ProductCreate(BaseModel):
    category_id: int
    name: str
    slug: str
    description: str | None = None
    detail_html: str | None = None
    cover_image: str | None = None
    images: list[str] | None = None
    price: float
    discount_price: float | None = None
    stock: int = 0
    status: str = "draft"


class ProductUpdate(BaseModel):
    category_id: int | None = None
    name: str | None = None
    slug: str | None = None
    description: str | None = None
    detail_html: str | None = None
    cover_image: str | None = None
    images: list[str] | None = None
    price: float | None = None
    discount_price: float | None = None
    stock: int | None = None
    status: str | None = None


class CategoryCreate(BaseModel):
    name: str
    parent_id: int | None = None
    sort_order: int = 0
    is_active: bool = True


class CategoryUpdate(BaseModel):
    name: str | None = None
    parent_id: int | None = None
    sort_order: int | None = None
    is_active: bool | None = None


class OrderStatusUpdate(BaseModel):
    status: str


class KnowledgeCreate(BaseModel):
    title: str
    content: str
    category: str = "faq"
    product_id: int | None = None
    is_active: bool = True


class KnowledgeUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    category: str | None = None
    is_active: bool | None = None


# ── Products ──────────────────────────────────────────────

@router.get("/products")
async def list_products(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    keyword: str | None = None,
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    query = select(Product)
    count_query = select(func.count(Product.id))

    if keyword:
        kw = f"%{keyword}%"
        query = query.where(or_(Product.name.ilike(kw), Product.description.ilike(kw)))
        count_query = count_query.where(or_(Product.name.ilike(kw), Product.description.ilike(kw)))
    if status:
        query = query.where(Product.status == status)
        count_query = count_query.where(Product.status == status)

    total = (await db.execute(count_query)).scalar() or 0
    query = query.order_by(Product.created_at.desc(), Product.id.desc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    products = result.scalars().all()

    return {
        "items": [
            {
                "id": p.id, "category_id": p.category_id, "name": p.name, "slug": p.slug,
                "description": p.description, "cover_image": p.cover_image,
                "price": float(p.price), "discount_price": float(p.discount_price) if p.discount_price else None,
                "stock": p.stock, "sales_count": p.sales_count,
                "status": p.status, "created_at": p.created_at.isoformat(),
            }
            for p in products
        ],
        "total": total, "page": page, "page_size": page_size,
    }


@router.post("/products", status_code=201)
async def create_product(
    data: ProductCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    product = Product(
        category_id=data.category_id, name=data.name, slug=data.slug,
        description=data.description, detail_html=data.detail_html,
        cover_image=data.cover_image, images=data.images,
        price=data.price, discount_price=data.discount_price,
        stock=data.stock, status=data.status,
    )
    db.add(product)
    await db.commit()
    await db.refresh(product)
    logger.bind(category="business").info(f"Admin create product id={product.id} name={product.name}")
    return {"id": product.id, "name": product.name}


@router.put("/products/{product_id}")
async def update_product(
    product_id: int,
    data: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="商品不存在")

    update_data = data.model_dump(exclude_none=True)
    if update_data:
        for key, val in update_data.items():
            setattr(product, key, val)
        await db.commit()
        await CacheManager.delete_pattern("product:*")
    return {"id": product.id, "status": "updated"}


@router.delete("/products/{product_id}")
async def delete_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="商品不存在")
    await db.delete(product)
    await db.commit()
    await CacheManager.delete_pattern("product:*")
    return {"status": "deleted"}


# ── Categories ────────────────────────────────────────────

@router.get("/categories")
async def list_categories(
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(Category).order_by(Category.parent_id, Category.sort_order))
    categories = result.scalars().all()

    def build_tree(parent_id=None):
        nodes = []
        for cat in categories:
            if cat.parent_id == parent_id:
                nodes.append({
                    "id": cat.id, "name": cat.name,
                    "parent_id": cat.parent_id, "sort_order": cat.sort_order,
                    "is_active": cat.is_active,
                    "children": build_tree(cat.id),
                })
        return nodes

    return build_tree(None)


@router.post("/categories", status_code=201)
async def create_category(
    data: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    cat = Category(name=data.name, parent_id=data.parent_id, sort_order=data.sort_order, is_active=data.is_active)
    db.add(cat)
    await db.commit()
    await db.refresh(cat)
    await CacheManager.delete_pattern("category:*")
    return {"id": cat.id, "name": cat.name}


@router.put("/categories/{cat_id}")
async def update_category(
    cat_id: int,
    data: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(Category).where(Category.id == cat_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="分类不存在")
    update_data = data.model_dump(exclude_none=True)
    if update_data:
        for key, val in update_data.items():
            setattr(cat, key, val)
        await db.commit()
        await CacheManager.delete_pattern("category:*")
    return {"status": "updated"}


@router.delete("/categories/{cat_id}")
async def delete_category(
    cat_id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(Category).where(Category.id == cat_id))
    cat = result.scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="分类不存在")
    await db.delete(cat)
    await db.commit()
    await CacheManager.delete_pattern("category:*")
    return {"status": "deleted"}


# ── Orders ────────────────────────────────────────────────

@router.get("/orders")
async def list_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: str | None = None,
    order_no: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    query = select(Order)
    count_q = select(func.count(Order.id))
    if status:
        query = query.where(Order.status == status)
        count_q = count_q.where(Order.status == status)
    if order_no:
        query = query.where(Order.order_no.contains(order_no))
        count_q = count_q.where(Order.order_no.contains(order_no))

    total = (await db.execute(count_q)).scalar() or 0
    query = query.order_by(Order.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    orders = result.scalars().all()

    status_map = {
        "pending_payment": "待付款", "pending_shipment": "待发货",
        "shipped": "已发货", "completed": "已完成", "cancelled": "已取消",
    }
    return {
        "items": [
            {
                "id": o.id, "order_no": o.order_no, "user_id": o.user_id,
                "status": o.status, "status_label": status_map.get(o.status, o.status),
                "total_amount": float(o.total_amount), "actual_amount": float(o.actual_amount),
                "remark": o.remark, "paid_at": o.paid_at.isoformat() if o.paid_at else None,
                "tracking_number": o.tracking_number, "carrier": o.carrier,
                "shipped_at": o.shipped_at.isoformat() if o.shipped_at else None,
                "created_at": o.created_at.isoformat(),
            }
            for o in orders
        ],
        "total": total, "page": page, "page_size": page_size,
    }


class OrderLogisticsUpdate(BaseModel):
    tracking_number: str | None = None
    carrier: str | None = None


@router.put("/orders/{order_id}/logistics")
async def update_order_logistics(
    order_id: int,
    data: OrderLogisticsUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(Order).where(Order.id == order_id))
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="订单不存在")
    from datetime import datetime, timezone
    if data.tracking_number is not None:
        order.tracking_number = data.tracking_number
    if data.carrier is not None:
        order.carrier = data.carrier
    if order.status == "shipped" and not order.shipped_at:
        order.shipped_at = datetime.now(timezone.utc)
    await db.commit()
    return {"status": "updated"}


@router.put("/orders/{order_id}")
async def update_order_status(
    order_id: int,
    data: OrderStatusUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(Order).where(Order.id == order_id))
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="订单不存在")
    valid_statuses = ["pending_payment", "pending_shipment", "shipped", "completed", "cancelled", "refunded"]
    if data.status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"无效状态，可选: {valid_statuses}")
    order.status = data.status
    await db.commit()
    logger.bind(category="business").info(f"Admin update order {order.order_no} status → {data.status}")
    return {"status": "updated"}


# ── Knowledge Docs ────────────────────────────────────────

@router.get("/knowledge")
async def list_knowledge(
    category: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    query = select(KnowledgeDoc)
    if category:
        query = query.where(KnowledgeDoc.category == category)
    query = query.order_by(KnowledgeDoc.category, KnowledgeDoc.created_at.desc())
    result = await db.execute(query)
    docs = result.scalars().all()
    return [
        {
            "id": d.id, "title": d.title, "content": d.content,
            "category": d.category, "product_id": d.product_id,
            "is_active": d.is_active, "created_at": d.created_at.isoformat(),
        }
        for d in docs
    ]


@router.post("/knowledge", status_code=201)
async def create_knowledge(
    data: KnowledgeCreate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    doc = KnowledgeDoc(
        title=data.title, content=data.content, category=data.category,
        product_id=data.product_id, is_active=data.is_active,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    logger.bind(category="business").info(f"Admin create knowledge doc id={doc.id} title={doc.title}")
    return {"id": doc.id, "title": doc.title}


@router.put("/knowledge/{doc_id}")
async def update_knowledge(
    doc_id: int,
    data: KnowledgeUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(KnowledgeDoc).where(KnowledgeDoc.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")
    update_data = data.model_dump(exclude_none=True)
    if update_data:
        for key, val in update_data.items():
            setattr(doc, key, val)
        await db.commit()
    return {"status": "updated"}


@router.delete("/knowledge/{doc_id}")
async def delete_knowledge(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(KnowledgeDoc).where(KnowledgeDoc.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")
    await db.delete(doc)
    await db.commit()
    return {"status": "deleted"}


# ── Support Tickets ──────────────────────────────────────────

class TicketReply(BaseModel):
    reply: str
    status: str = "replied"


@router.get("/tickets")
async def list_tickets(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    query = select(SupportTicket)
    count_q = select(func.count(SupportTicket.id))
    if status:
        query = query.where(SupportTicket.status == status)
        count_q = count_q.where(SupportTicket.status == status)

    total = (await db.execute(count_q)).scalar() or 0
    query = query.order_by(SupportTicket.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    tickets = result.scalars().all()

    status_map = {"pending": "待处理", "processing": "处理中", "replied": "已回复", "closed": "已关闭"}
    return {
        "items": [
            {
                "id": t.id, "user_id": t.user_id, "title": t.title, "content": t.content,
                "status": t.status, "status_label": status_map.get(t.status, t.status),
                "reply": t.reply, "replied_at": t.replied_at.isoformat() if t.replied_at else None,
                "closed_at": t.closed_at.isoformat() if t.closed_at else None,
                "created_at": t.created_at.isoformat(),
            }
            for t in tickets
        ],
        "total": total, "page": page, "page_size": page_size,
    }


@router.put("/tickets/{ticket_id}")
async def reply_ticket(
    ticket_id: int,
    data: TicketReply,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="工单不存在")

    from datetime import datetime, timezone
    ticket.reply = data.reply
    ticket.status = data.status
    ticket.admin_id = admin.id
    ticket.replied_at = datetime.now(timezone.utc)
    if data.status == "closed":
        ticket.closed_at = datetime.now(timezone.utc)
    await db.commit()
    logger.bind(category="business").info(f"Admin {admin.id} reply ticket {ticket.id} → {data.status}")
    return {"status": "updated"}


# ── User Management ──────────────────────────────────────────

@router.get("/users")
async def list_users(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    role: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    query = select(User)
    count_q = select(func.count(User.id))
    if role:
        query = query.where(User.role == role)
        count_q = count_q.where(User.role == role)

    total = (await db.execute(count_q)).scalar() or 0
    query = query.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    users = result.scalars().all()
    return {
        "items": [
            {
                "id": u.id, "username": u.username, "email": u.email,
                "phone": u.phone, "role": u.role, "is_active": u.is_active,
                "created_at": u.created_at.isoformat(),
            }
            for u in users
        ],
        "total": total, "page": page, "page_size": page_size,
    }


@router.post("/users", status_code=201)
async def create_user(
    data: CreateUserByAdmin,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    exists = await db.execute(
        select(User).where((User.email == data.email) | (User.username == data.username))
    )
    if exists.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="用户名或邮箱已存在")
    if data.phone:
        phone_exists = await db.execute(select(User).where(User.phone == data.phone))
        if phone_exists.scalar_one_or_none():
            raise HTTPException(status_code=409, detail="手机号已存在")

    user = User(
        username=data.username, email=data.email, phone=data.phone,
        password_hash=hash_password(data.password), role=data.role,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    logger.bind(category="business").info(f"Admin {admin.id} create user id={user.id} role={user.role}")
    return {"id": user.id, "username": user.username, "role": user.role}


@router.put("/users/{user_id}")
async def update_user(
    user_id: int,
    data: UpdateUserByAdmin,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    if user.id == admin.id and data.role is not None and data.role != "admin":
        raise HTTPException(status_code=400, detail="不能修改自己的角色")

    update_data = data.model_dump(exclude_none=True)
    if update_data:
        for key, val in update_data.items():
            if key == "password":
                setattr(user, "password_hash", hash_password(val))
            else:
                setattr(user, key, val)
        await db.commit()
    return {"status": "updated"}


# ── After-Sales ──────────────────────────────────────────

@router.get("/after-sales")
async def list_after_sales(
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    from app.services.after_sale_service import AfterSaleService
    return await AfterSaleService.list_all(db, page, page_size, status)


@router.post("/after-sales/{after_sale_id}/approve")
async def approve_after_sale(
    after_sale_id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    from app.services.after_sale_service import AfterSaleService
    result = await AfterSaleService.approve(db, after_sale_id)
    logger.bind(category="business").info(f"Admin {admin.id} approved after-sale #{after_sale_id}")
    return {"status": "approved", "id": result.id}


@router.post("/after-sales/{after_sale_id}/reject")
async def reject_after_sale(
    after_sale_id: int,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    from app.services.after_sale_service import AfterSaleService
    result = await AfterSaleService.reject(db, after_sale_id)
    logger.bind(category="business").info(f"Admin {admin.id} rejected after-sale #{after_sale_id}")
    return {"status": "rejected", "id": result.id}
