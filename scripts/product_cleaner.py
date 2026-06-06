"""
商品数据清洗流水线

处理流程:
  原始数据 → strip_whitespace → normalize_price → map_category
          → sanitize_html → validate_image → generate_slug
          → validate_required → dedup_check → 清洗后的 dict

用法:
  from scripts.product_cleaner import ProductCleaner
  cleaner = ProductCleaner(category_map)
  results = cleaner.process_batch(raw_products)
"""
from __future__ import annotations

import re
import json
import hashlib
from typing import Any
from dataclasses import dataclass, field
from datetime import datetime


# ── 价格清洗 ──
def clean_price(raw: Any) -> float | None:
    """从各种格式中提取价格数值。

    "¥8,999.00" → 8999.0
    "8999元"    → 8999.0
    "8999"      → 8999.0
    8999        → 8999.0
    "￥ 6,999"  → 6999.0
    """
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return float(raw)
    if isinstance(raw, str):
        digits = re.sub(r"[^\d.]", "", raw)
        try:
            return float(digits)
        except ValueError:
            return None
    return None


# ── 库存/销量清洗 ──
def clean_int(raw: Any) -> int | None:
    """提取整数。 "100+" → 100, "约200" → 200, "" → 0"""
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return int(raw)
    if isinstance(raw, str):
        digits = re.sub(r"[^\d]", "", raw)
        return int(digits) if digits else 0
    return None


# ── 分类模糊匹配 ──
def fuzzy_match_category(input_name: str, known_categories: dict[str, int]) -> tuple[int | None, str | None]:
    """模糊匹配分类名，返回 (category_id, matched_name)。

    匹配优先级: 精确匹配 > 包含匹配 > 关键词匹配
    """
    if not input_name or not input_name.strip():
        return None, None

    name = input_name.strip()
    name_lower = name.lower()

    # 1. 精确匹配
    if name in known_categories:
        return known_categories[name], name

    # 2. 已知分类名包含在输入中 ("智能手机" 包含 "手机")
    for cat_name, cat_id in known_categories.items():
        if cat_name in name or name in cat_name:
            return cat_id, cat_name

    # 3. 关键词映射
    keyword_map = {
        "手机": ["手机", "phone", "mobile", "iphone", "华为", "小米", "oppo", "vivo", "三星"],
        "平板电脑": ["平板", "pad", "tablet", "ipad", "matepad"],
        "耳机音箱": ["耳机", "音箱", "音响", "airpods", "freebuds", "buds", "jbl", "bose", "sony"],
        "笔记本": ["笔记本", "laptop", "macbook", "thinkpad", "rog", "book", "pro", "air"],
        "台式机": ["台式", "desktop", "mac mini", "mini", "拯救者", "组装"],
        "男装": ["男", "夹克", "裤", "衫", "西装", "polo"],
        "女装": ["女", "裙", "连衣裙", "阔腿", "大衣"],
        "厨房电器": ["锅", "咖啡", "榨汁", "烤箱", "微波", "电磁炉", "破壁"],
        "生活日用": ["枕", "吹风", "收纳", "清洁", "拖把", "毛巾"],
    }

    for cat_name, keywords in keyword_map.items():
        for kw in keywords:
            if kw in name_lower:
                if cat_name in known_categories:
                    return known_categories[cat_name], cat_name

    return None, None


# ── Slug 生成 ──
def generate_slug(name: str) -> str:
    """从商品名生成 URL 友好的 slug。

    英文品牌名保留，中文部分用哈希后缀防冲突。
    "iPhone 16 Pro Max" → "iphone-16-pro-max"
    "纯棉休闲长裤"       → "product-a3f2b91c"
    """
    # 提取英文/数字部分
    en_parts = re.findall(r"[a-zA-Z0-9]+", name)
    if en_parts:
        slug = "-".join(en_parts).lower()
        return re.sub(r"-{2,}", "-", slug)[:80]

    # 纯中文名 → 用 hash 生成唯一 slug
    hash_suffix = hashlib.md5(name.encode()).hexdigest()[:8]
    return f"product-{hash_suffix}"


# ── 图片 URL 清洗 ──
PLACEHOLDER_BASE = "https://picsum.photos/seed"

def clean_image_url(raw: Any, product_name: str) -> str:
    """校验图片 URL，无效则返回占位图。"""
    if raw and isinstance(raw, str) and raw.strip():
        url = raw.strip()
        if url.startswith("http://") or url.startswith("https://"):
            return url
    # 生成与商品名绑定的占位图（同一商品名始终同图）
    seed = re.sub(r"\s+", "-", product_name.strip().lower())[:20]
    return f"{PLACEHOLDER_BASE}/{seed}/400/400"


# ── HTML 清洗 ──
def sanitize_html(raw: Any) -> str | None:
    """清洗 HTML 内容：去除 script 标签、保留安全标签。"""
    if not raw or not isinstance(raw, str):
        return None
    cleaned = raw.strip()
    # 移除 script / iframe / object 标签
    cleaned = re.sub(r"<(script|iframe|object|embed)[\s\S]*?</\1>", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"<(script|iframe|object|embed)\s[^>]*/>", "", cleaned, flags=re.IGNORECASE)
    return cleaned if cleaned else None


# ── 文本描述清洗 ──
def clean_description(raw: Any) -> str | None:
    """清洗纯文本描述：去控制字符、合并空白、截断超长。"""
    if not raw or not isinstance(raw, str):
        return None
    text = raw.strip()
    # 去掉控制字符和零宽字符
    text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f​-‏ - ]", "", text)
    # 合并连续空白
    text = re.sub(r"\s+", " ", text)
    return text[:2000] if text else None


# ── 清洗结果 ──
@dataclass
class CleanResult:
    index: int                        # 原始数据中的序号
    product: dict | None = None       # 清洗后数据（None 表示被跳过）
    warnings: list[str] = field(default_factory=list)
    skipped: bool = False
    skip_reason: str = ""


class ProductCleaner:
    """商品数据清洗器。"""

    def __init__(self, category_map: dict[str, int]):
        """
        category_map: 子分类名 → ID 的映射，如 {"手机": 2, "平板电脑": 3}
        """
        self.category_map = category_map
        self.existing_slugs: set[str] = set()
        self.existing_names: dict[int, set[str]] = {}  # category_id → {name_lower, ...}

    def set_existing(self, slugs: set[str], names_by_cat: dict[int, set[str]]):
        """注入已有商品数据，用于去重检测。"""
        self.existing_slugs = slugs
        self.existing_names = names_by_cat

    def clean_one(self, index: int, raw: dict) -> CleanResult:
        """清洗单条商品数据。"""
        warnings: list[str] = []
        product: dict = {}

        # ── 1. 名称 ──
        name = (raw.get("name") or raw.get("title") or "").strip()
        if not name:
            return CleanResult(index, skipped=True, skip_reason="缺少商品名称")
        if len(name) > 200:
            name = name[:200]
            warnings.append("名称过长，已截断至200字符")
        product["name"] = name

        # ── 2. Slug ──
        slug = (raw.get("slug") or "").strip()
        raw_name = raw.get("name") or ""
        if not slug:
            detected_pinyin = raw_name.strip() if raw_name.isascii() and raw_name.strip() else ""
            slug = detected_pinyin or generate_slug(name)
        slug = re.sub(r"[^a-zA-Z0-9\-]", "", slug.replace(" ", "-")).lower()[:80]
        if slug in self.existing_slugs:
            slug = f"{slug}-{hashlib.md5(name.encode()).hexdigest()[:6]}"
        self.existing_slugs.add(slug)
        product["slug"] = slug

        # ── 3. 分类 ──
        cat_input = raw.get("category") or raw.get("category_name") or raw.get("cat") or ""
        cat_id, matched_name = fuzzy_match_category(str(cat_input), self.category_map)
        if cat_id is None:
            return CleanResult(index, skipped=True, skip_reason=f"无法匹配分类: '{cat_input}'")
        if matched_name != cat_input:
            warnings.append(f"分类 '{cat_input}' → 匹配为 '{matched_name}'")
        product["category_id"] = cat_id

        # ── 4. 价格 ──
        price = clean_price(raw.get("price"))
        if price is None or price <= 0:
            return CleanResult(index, skipped=True, skip_reason=f"价格无效: {raw.get('price')}")
        if price > 99999999:
            return CleanResult(index, skipped=True, skip_reason=f"价格异常过高: {price}")
        product["price"] = round(price, 2)

        discount = clean_price(raw.get("discount_price") or raw.get("sale_price"))
        if discount is not None and discount > 0 and discount < product["price"]:
            product["discount_price"] = round(discount, 2)
        elif discount is not None and discount >= product["price"]:
            warnings.append(f"折扣价({discount})>=原价({product['price']})，已忽略折扣")

        # ── 5. 库存 ──
        stock = clean_int(raw.get("stock") or raw.get("inventory") or raw.get("qty"))
        product["stock"] = max(0, stock) if stock is not None else 0

        # ── 6. 销量 ──
        sales = clean_int(raw.get("sales_count") or raw.get("sales") or raw.get("sold"))
        product["sales_count"] = max(0, sales) if sales is not None else 0

        # ── 7. 描述 ──
        desc = clean_description(raw.get("description") or raw.get("desc") or raw.get("intro"))
        product["description"] = desc

        # ── 8. 详情 HTML ──
        detail = sanitize_html(raw.get("detail_html") or raw.get("detail") or raw.get("html"))
        product["detail_html"] = detail

        # ── 9. 图片 ──
        img = clean_image_url(raw.get("cover_image") or raw.get("image") or raw.get("img"), name)
        product["cover_image"] = img

        # ── 10. 状态 ──
        status = str(raw.get("status") or "published").strip().lower()
        if status not in ("published", "draft", "offline"):
            status = "published"
        if product["stock"] == 0:
            status = "draft"
            warnings.append("库存为0，自动设为 draft")
        if product["price"] <= 0:
            status = "draft"
        product["status"] = status

        # ── 11. 去重检测 ──
        name_lower = name.lower()
        cat_names = self.existing_names.setdefault(cat_id, set())
        if name_lower in cat_names:
            warnings.append(f"疑似重复: '{name}' 在该分类下已存在")
        cat_names.add(name_lower)

        return CleanResult(index=index, product=product, warnings=warnings)

    def process_batch(self, raw_list: list[dict]) -> list[CleanResult]:
        """批量清洗，返回结果列表。"""
        results = []
        for i, raw in enumerate(raw_list):
            result = self.clean_one(i, raw)
            results.append(result)
        return results


# ── 清洗报告 ──
def print_report(results: list[CleanResult], output_path: str = "") -> dict:
    """打印清洗报告，返回统计摘要。"""
    inserted = [r for r in results if r.product and not r.skipped]
    skipped = [r for r in results if r.skipped]
    warned = [r for r in inserted if r.warnings]

    report = {
        "total": len(results),
        "inserted": len(inserted),
        "skipped": len(skipped),
        "with_warnings": len(warned),
        "timestamp": datetime.now().isoformat(),
        "skipped_details": [
            {"index": s.index, "reason": s.skip_reason} for s in skipped
        ],
        "warnings_details": [
            {"index": w.index, "name": w.product.get("name") if w.product else "N/A", "warnings": w.warnings}
            for w in warned
        ],
    }

    print(f"\n{'='*60}")
    print(f"  商品数据清洗报告")
    print(f"{'='*60}")
    print(f"  总计: {report['total']}  成功: {report['inserted']}  跳过: {report['skipped']}  有警告: {report['with_warnings']}")
    print(f"{'─'*60}")

    if skipped:
        print(f"\n  ❌ 跳过项 ({len(skipped)}):")
        for s in skipped:
            print(f"     #{s.index}: {s.skip_reason}")

    if warned:
        print(f"\n  ⚠️  警告项 ({len(warned)}):")
        for w in warned:
            name = w.product.get("name", "N/A") if w.product else "N/A"
            print(f"     #{w.index} '{name}': {'; '.join(w.warnings)}")

    print(f"{'─'*60}")

    if output_path:
        report_file = output_path.replace(".csv", ".json").replace(".json", "-report.json")
        with open(report_file, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)
        print(f"  报告已保存: {report_file}")

    return report
