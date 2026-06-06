"""
种子数据：分类 + 商品 + 知识库 FAQ。

商品图片来源: placehold.co（带商品名称文字的占位图，保证图文匹配）。
如需真实商品图，将图片放入 frontend/public/images/products/，
文件命名与 slug 对应（如 iphone-16-pro-max.jpg），脚本会自动检测本地图片。
"""
import asyncio
import os
import sys
import urllib.parse
from pathlib import Path

_BACKEND = str(Path(__file__).resolve().parent.parent / "backend")
if _BACKEND not in sys.path:
    sys.path.insert(0, _BACKEND)

from sqlalchemy import select, func, text
from app.database import _get_sessionmaker
from app.models.category import Category
from app.models.product import Product

LOCAL_IMG_DIR = os.path.join(
    os.path.dirname(__file__), "..", "frontend", "public", "images", "products"
)


def product_image(slug: str, name: str) -> str:
    """优先用本地图片，不存在则生成带商品首字的彩色 SVG data URL 占位图。"""
    for ext in (".jpg", ".png", ".webp"):
        if os.path.exists(os.path.join(LOCAL_IMG_DIR, slug + ext)):
            return f"/images/products/{slug}{ext}"
    import hashlib
    colors = [
        "#6366f1", "#f04e2c", "#10b981", "#f59e0b", "#ec4899",
        "#3b82f6", "#14b8a6", "#8b5cf6", "#ef4444", "#84cc16",
    ]
    c = colors[int(hashlib.md5(slug.encode()).hexdigest()[:2], 16) % len(colors)]
    text = name.strip()[:2]
    # 精简 SVG，无需 url-encode 中文（SVG 支持 UTF-8），safe 保留 XML 需要的字符
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect fill="{c}" width="400" height="400"/><text fill="#fff" font-size="80" font-family="Arial" font-weight="bold" x="200" y="225" text-anchor="middle">{text}</text></svg>'
    return f"data:image/svg+xml,{urllib.parse.quote(svg, safe=':/#?&=<>\"')}"


# ── 分类 ──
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
    {"name": "家居生活", "sort_order": 4, "children": [
        {"name": "厨房电器", "sort_order": 1},
        {"name": "生活日用", "sort_order": 2},
    ]},
]

# ── 商品 ──
products_data = [
    # ── 手机 ──
    {
        "category": "手机", "name": "iPhone 16 Pro Max", "slug": "iphone-16-pro-max",
        "description": "A18 Pro 芯片 · 钛金属机身 · 4800 万像素主摄 · 5 倍长焦 · USB-C · 电池续航 33h",
        "detail_html": """<h3>旗舰性能</h3><p>A18 Pro 芯片，3nm 制程，CPU 比上代快 20%。</p>
<h3>影像系统</h3><p>4800 万像素融合式主摄 + 1200 万超广角 + 1200 万 5 倍长焦。</p>
<h3>全天续航</h3><p>视频播放最长 33 小时，MagSafe 无线充电。</p>""",
        "price": 9999, "stock": 120, "sales_count": 5280, "status": "published",
    },
    {
        "category": "手机", "name": "华为 Mate 70 Pro", "slug": "huawei-mate70-pro",
        "description": "麒麟 9100 · 卫星通信 · 昆仑玻璃 · 5000mAh 大电池 · HarmonyOS 5.0",
        "detail_html": """<h3>国产旗舰</h3><p>麒麟 9100 芯片，搭载鸿蒙 OS，全场景智慧互联。</p>
<h3>卫星通信</h3><p>支持北斗卫星消息，无地面信号也能联络。</p>""",
        "price": 6999, "stock": 80, "sales_count": 4200, "status": "published",
    },
    {
        "category": "手机", "name": "小米 15 Pro", "slug": "xiaomi-15-pro",
        "description": "骁龙 8 Gen 4 · 徕卡光学镜头 · 120W 快充 · 2K 屏幕 · IP68",
        "detail_html": """<h3>性能猛兽</h3><p>骁龙 8 Gen 4，120W 超级快充，19 分钟充满。</p>
<h3>徕卡影像</h3><p>徕卡 Summilux 镜头，一英寸大底主摄。</p>""",
        "price": 5299, "stock": 150, "sales_count": 6800, "status": "published",
    },
    {
        "category": "手机", "name": "OPPO Find X8 Pro", "slug": "oppo-find-x8-pro",
        "description": "天玑 9400 · 哈苏人像 · 100W 快充 · 6.78\" 曲面屏",
        "price": 5999, "discount_price": 5499, "stock": 90, "sales_count": 3100, "status": "published",
    },
    {
        "category": "手机", "name": "vivo X200 Pro", "slug": "vivo-x200-pro",
        "description": "蔡司 APO 长焦 · 天玑 9400 · 6000mAh · 80W 快充",
        "price": 4999, "stock": 110, "sales_count": 2800, "status": "published",
    },

    # ── 平板 ──
    {
        "category": "平板电脑", "name": "iPad Pro M4", "slug": "ipad-pro-m4",
        "description": "M4 芯片 · Ultra Retina XDR 屏 · Apple Pencil Pro · 厚度仅 5.1mm",
        "detail_html": """<h3>极致轻薄</h3><p>5.1mm 薄，444g 轻，M4 芯片性能翻倍。</p>
<h3>Ultra Retina XDR</h3><p>双层 OLED，1600nit 峰值亮度。</p>""",
        "price": 6799, "stock": 50, "sales_count": 1890, "status": "published",
    },
    {
        "category": "平板电脑", "name": "华为 MatePad Pro 14", "slug": "matepad-pro-14",
        "description": "麒麟 9100 · OLED 柔性屏 · 天生会画 · 星闪连接",
        "price": 4299, "stock": 60, "sales_count": 1500, "status": "published",
    },

    # ── 耳机音箱 ──
    {
        "category": "耳机音箱", "name": "AirPods Pro 2", "slug": "airpods-pro-2",
        "description": "H2 芯片 · 自适应降噪 · 个性化空间音频 · USB-C · 6h 续航",
        "price": 1899, "stock": 200, "sales_count": 10240, "status": "published",
    },
    {
        "category": "耳机音箱", "name": "华为 FreeBuds 6", "slug": "huawei-freebuds-6",
        "description": "星闪连接 · 旗舰降噪 · Hi-Res 认证 · 8h 续航",
        "price": 1299, "discount_price": 999, "stock": 180, "sales_count": 5200, "status": "published",
    },
    {
        "category": "耳机音箱", "name": "JBL 蓝牙音箱 GO 4", "slug": "jbl-go4",
        "description": "5W 输出 · IP67 防水防尘 · 7h 续航 · 口袋便携",
        "price": 299, "stock": 350, "sales_count": 8900, "status": "published",
    },

    # ── 笔记本 ──
    {
        "category": "笔记本", "name": "MacBook Pro 14 M4 Pro", "slug": "macbook-pro-14-m4",
        "description": "M4 Pro 芯片 · Liquid Retina XDR · 18h 续航 · 16GB/512GB",
        "detail_html": """<h3>M4 Pro 性能</h3><p>12 核 CPU + 18 核 GPU，视频渲染快 3 倍。</p>
<h3>Liquid Retina XDR</h3><p>120Hz ProMotion，1600nit HDR 亮度。</p>""",
        "price": 14999, "stock": 30, "sales_count": 2560, "status": "published",
    },
    {
        "category": "笔记本", "name": "ThinkPad X1 Carbon", "slug": "thinkpad-x1-carbon",
        "description": "Ultra 7 155H · 14\" 2.8K · 14.96mm 薄 · 1.08kg · 军标认证",
        "detail_html": """<h3>商务标杆</h3><p>12 项 MIL-STD-810H 军标认证，极端环境可靠运行。</p>
<h3>极致轻薄</h3><p>1.08kg，14.96mm，键盘手感业界一流。</p>""",
        "price": 9999, "discount_price": 8999, "stock": 45, "sales_count": 1430, "status": "published",
    },
    {
        "category": "笔记本", "name": "ROG 幻 16 Air", "slug": "rog-zephyrus-g16",
        "description": "RTX 4070 · Ultra 9 185H · 16\" 2.5K 240Hz · RGB 键盘",
        "price": 13999, "stock": 25, "sales_count": 980, "status": "published",
    },

    # ── 台式机 ──
    {
        "category": "台式机", "name": "Mac Mini M4", "slug": "mac-mini-m4",
        "description": "M4 芯片 · 12.7cm 见方 · 16GB 统一内存 · 256GB SSD",
        "price": 4799, "stock": 65, "sales_count": 890, "status": "published",
    },
    {
        "category": "台式机", "name": "联想拯救者刃 9000K", "slug": "lenovo-legion-tower",
        "description": "i9-14900KF + RTX 4090 · 32GB DDR5 · 1TB SSD · 水冷",
        "price": 24999, "stock": 10, "sales_count": 320, "status": "published",
    },

    # ── 男装 ──
    {
        "category": "男装", "name": "商务休闲夹克", "slug": "biz-casual-jacket",
        "description": "春秋薄款 · 棉质面料 · 立体剪裁 · 三色可选 · 百搭通勤",
        "price": 399, "stock": 500, "sales_count": 20480, "status": "published",
    },
    {
        "category": "男装", "name": "纯棉休闲长裤", "slug": "cotton-casual-pants",
        "description": "100% 新疆长绒棉 · 直筒版型 · 免烫工艺 · 四季可穿",
        "price": 259, "discount_price": 199, "stock": 600, "sales_count": 15200, "status": "published",
    },
    {
        "category": "男装", "name": "美利奴羊毛衫", "slug": "merino-wool-sweater",
        "description": "100% 美利奴羊毛 · 12 针细密织法 · 亲肤不扎 · 可机洗",
        "price": 599, "stock": 280, "sales_count": 6700, "status": "published",
    },

    # ── 女装 ──
    {
        "category": "女装", "name": "法式碎花连衣裙", "slug": "floral-dress",
        "description": "夏季新款 · 100% 桑蚕丝 · 清新碎花印花 · A 字版型",
        "price": 299, "discount_price": 229, "stock": 350, "sales_count": 38910, "status": "published",
    },
    {
        "category": "女装", "name": "高腰阔腿裤", "slug": "wide-leg-pants",
        "description": "垂感面料 · 高腰显瘦 · 九分设计 · 通勤百搭 · 四色可选",
        "price": 199, "stock": 450, "sales_count": 12300, "status": "published",
    },
    {
        "category": "女装", "name": "羊绒混纺大衣", "slug": "cashmere-blend-coat",
        "description": "10% 羊绒混纺 · 手工双面呢 · 廓形剪裁 · 经典驼色",
        "price": 1299, "discount_price": 899, "stock": 120, "sales_count": 4100, "status": "published",
    },

    # ── 厨房电器 ──
    {
        "category": "厨房电器", "name": "空气炸锅 5L", "slug": "air-fryer-5l",
        "description": "5L 大容量 · 360° 热风循环 · 无油炸 · 触控面板 · 不粘内胆",
        "price": 399, "discount_price": 299, "stock": 400, "sales_count": 25000, "status": "published",
    },
    {
        "category": "厨房电器", "name": "全自动咖啡机", "slug": "auto-coffee-machine",
        "description": "15bar 压力 · 豆仓一体研磨 · 蒸汽打奶泡 · 1.5L 水箱",
        "price": 1999, "discount_price": 1599, "stock": 80, "sales_count": 3600, "status": "published",
    },

    # ── 生活日用 ──
    {
        "category": "生活日用", "name": "记忆棉颈椎枕", "slug": "memory-foam-pillow",
        "description": "慢回弹记忆棉 · 人体工学曲线 · 透气面料 · 可拆洗枕套",
        "price": 159, "stock": 800, "sales_count": 45000, "status": "published",
    },
    {
        "category": "生活日用", "name": "负离子高速吹风机", "slug": "ionic-hair-dryer",
        "description": "11 万转/分 · 负离子护发 · 智能恒温 · 轻至 350g · 噪音 < 60dB",
        "price": 599, "discount_price": 399, "stock": 220, "sales_count": 18700, "status": "published",
    },
]


async def seed():
    maker = _get_sessionmaker()  # _get_sessionmaker 内部会自动调用 _get_engine() 初始化引擎
    async with maker() as db:
        count = (await db.execute(select(func.count()).select_from(Category))).scalar()
        if count and count > 0:
            # 清理旧数据重新播种（禁用外键检查后逆序删除）
            await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
            await db.execute(text("DELETE FROM order_item"))
            await db.execute(text("DELETE FROM payment"))
            await db.execute(text("DELETE FROM review"))
            await db.execute(text("DELETE FROM browsing_history"))
            await db.execute(text("DELETE FROM favorite"))
            await db.execute(text("DELETE FROM `order`"))
            await db.execute(text("DELETE FROM cart_item"))
            await db.execute(text("DELETE FROM knowledge_doc"))
            await db.execute(text("DELETE FROM product"))
            await db.execute(text("DELETE FROM category"))
            await db.execute(text("SET FOREIGN_KEY_CHECKS=1"))
            await db.commit()

        # 创建分类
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

        # 创建商品
        for p_data in products_data:
            cat_name = p_data.pop("category")
            cat_id = created.get(cat_name)
            if not cat_id:
                print(f"  WARN: unknown category '{cat_name}', skipping {p_data['name']}")
                continue
            p_data["category_id"] = cat_id
            p_data["cover_image"] = product_image(p_data["slug"], p_data["name"])
            db.add(Product(**p_data))

        await db.commit()
        print(f"Seeded: {len(categories_data)} top categories, {sum(len(t['children']) for t in categories_data)} sub-categories, {len(products_data)} products.")


if __name__ == "__main__":
    asyncio.run(seed())
