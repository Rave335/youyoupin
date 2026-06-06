"""AI 客服工具集 - 供 LLM 调用查询订单、商品等实时数据。"""
from langchain_core.tools import tool
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.order import Order
from app.models.product import Product


@tool
def search_product(keyword: str) -> str:
    """搜索商品，输入关键词返回匹配的商品名称和价格列表。"""
    # tool 无法直接访问 db session，运行时通过 partial 注入
    return ""






@tool
def lookup_order(order_no: str) -> str:
    """根据订单号查询订单状态。"""
    return ""


@tool
def get_product_detail(product_name: str) -> str:
    """查询指定商品的详细信息，包括价格、库存、规格等。"""
    return ""


class AITools:
    """工具集管理，支持运行时注入 db session 和 user_id。"""

    @staticmethod
    def build_search_product(db: AsyncSession):
        async def _impl(keyword: str) -> str:
            result = await db.execute(
                select(Product).where(
                    Product.status == "published",
                    (Product.name.contains(keyword)) | (Product.description.contains(keyword)),
                ).limit(5)
            )
            products = result.scalars().all()
            if not products:
                return "未找到相关商品"
            lines = []
            for p in products:
                price = p.discount_price if p.discount_price else p.price
                lines.append(f"- {p.name}：¥{price}（库存{p.stock}件）")
            return "\n".join(lines)
        return _impl

    @staticmethod
    def build_lookup_order(db: AsyncSession, user_id: int):
        async def _impl(order_no: str) -> str:
            result = await db.execute(
                select(Order).where(Order.order_no == order_no, Order.user_id == user_id)
            )
            order = result.scalar_one_or_none()
            if not order:
                return "未找到该订单，请核对订单号"
            status_map = {
                "pending_payment": "待付款",
                "pending_shipment": "待发货",
                "shipped": "已发货",
                "completed": "已完成",
                "cancelled": "已取消",
            }
            return (
                f"订单 {order_no}：状态-{status_map.get(order.status, order.status)}，"
                f"金额-¥{order.actual_amount}，"
                f"下单时间-{order.created_at.strftime('%Y-%m-%d %H:%M')}"
            )
        return _impl

    @staticmethod
    def build_get_product_detail(db: AsyncSession):
        async def _impl(product_name: str) -> str:
            result = await db.execute(
                select(Product).where(
                    Product.status == "published",
                    Product.name.contains(product_name),
                ).limit(1)
            )
            product = result.scalar_one_or_none()
            if not product:
                return "未找到该商品"
            price = product.discount_price if product.discount_price else product.price
            return (
                f"{product.name}：价格 ¥{price}，库存 {product.stock}件，"
                f"已售 {product.sales_count}件。{product.description or ''}"
            )
        return _impl
