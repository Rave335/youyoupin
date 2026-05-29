"""Seed test data: categories + products."""
import asyncio
import sys
sys.path.insert(0, "backend")

from app.database import _get_sessionmaker, _get_engine
from app.models.category import Category
from app.models.product import Product

categories_data = [
    {"name": "手机数码", "sort_order": 1, "children": [
        {"name": "手机", "sort_order": 1},
        {"name": "平板电脑", "sort_order": 2},
        {"name": "耳机音箱", "sort_order": 3},
    ]},
    {"name": "电脑办公", "sort_order": 2, "children": [
        {"name": "笔记本", "sort_order": 1},
        {"name": "台式机", "sort_order": 2},
    ]},
    {"name": "服装鞋帽", "sort_order": 3, "children": [
        {"name": "男装", "sort_order": 1},
        {"name": "女装", "sort_order": 2},
    ]},
]


async def seed():
    engine = _get_engine()
    maker = _get_sessionmaker()
    async with maker() as db:
        # Check existing data
        from sqlalchemy import select, func
        count = (await db.execute(select(func.count()).select_from(Category))).scalar()
        if count and count > 0:
            print(f"Already have {count} categories, skipping seed.")
            return

        # Create categories
        created = {}
        for top in categories_data:
            cat = Category(name=top["name"], parent_id=None, sort_order=top["sort_order"])
            db.add(cat)
            await db.flush()
            created[top["name"]] = cat.id

            for child in top["children"]:
                sub = Category(name=child["name"], parent_id=cat.id, sort_order=child["sort_order"])
                db.add(sub)
                await db.flush()
                created[child["name"]] = sub.id

        # Create products
        products = [
            {"category_id": created["手机"], "name": "iPhone 16 Pro Max", "slug": "iphone-16-pro-max", "description": "苹果最新旗舰手机，A18 Pro芯片", "cover_image": "https://picsum.photos/seed/iphone16/400/400", "price": 9999.00, "stock": 100, "sales_count": 528, "status": "published"},
            {"category_id": created["手机"], "name": "Samsung Galaxy S25 Ultra", "slug": "samsung-s25-ultra", "description": "三星旗舰，AI智能拍照", "cover_image": "https://picsum.photos/seed/samsung25/400/400", "price": 8999.00, "discount_price": 8499.00, "stock": 80, "sales_count": 312, "status": "published"},
            {"category_id": created["手机"], "name": "Xiaomi 15 Pro", "slug": "xiaomi-15-pro", "description": "小米15 Pro，徕卡影像", "cover_image": "https://picsum.photos/seed/xiaomi15/400/400", "price": 4999.00, "stock": 200, "sales_count": 756, "status": "published"},
            {"category_id": created["平板电脑"], "name": "iPad Pro M4", "slug": "ipad-pro-m4", "description": "M4芯片，极致轻薄", "cover_image": "https://picsum.photos/seed/ipadm4/400/400", "price": 6799.00, "stock": 50, "sales_count": 189, "status": "published"},
            {"category_id": created["耳机音箱"], "name": "AirPods Pro 2", "slug": "airpods-pro-2", "description": "主动降噪，自适应音频", "cover_image": "https://picsum.photos/seed/airpods/400/400", "price": 1899.00, "stock": 150, "sales_count": 1024, "status": "published"},
            {"category_id": created["笔记本"], "name": "MacBook Pro 14 M4", "slug": "macbook-pro-m4", "description": "M4 Pro芯片，Liquid Retina XDR屏", "cover_image": "https://picsum.photos/seed/macbook/400/400", "price": 14999.00, "stock": 30, "sales_count": 256, "status": "published"},
            {"category_id": created["笔记本"], "name": "ThinkPad X1 Carbon", "slug": "thinkpad-x1c", "description": "商务轻薄本标杆", "cover_image": "https://picsum.photos/seed/thinkpad/400/400", "price": 9999.00, "discount_price": 8999.00, "stock": 45, "sales_count": 143, "status": "published"},
            {"category_id": created["台式机"], "name": "Mac Mini M4", "slug": "mac-mini-m4", "description": "最小的Mac桌面主机", "cover_image": "https://picsum.photos/seed/macmini/400/400", "price": 4799.00, "stock": 60, "sales_count": 89, "status": "published"},
            {"category_id": created["男装"], "name": "商务休闲夹克", "slug": "biz-casual-jacket", "description": "春秋薄款，百搭通勤", "cover_image": "https://picsum.photos/seed/jacket/400/400", "price": 399.00, "stock": 500, "sales_count": 2048, "status": "published"},
            {"category_id": created["女装"], "name": "法式碎花连衣裙", "slug": "floral-dress", "description": "夏季新款，清新碎花", "cover_image": "https://picsum.photos/seed/dress/400/400", "price": 299.00, "discount_price": 199.00, "stock": 300, "sales_count": 3891, "status": "published"},
        ]

        for p in products:
            db.add(Product(**p))

        await db.commit()
        print(f"Seeded {len(created)} categories and {len(products)} products.")


if __name__ == "__main__":
    asyncio.run(seed())
