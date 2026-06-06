"""
商品批量导入脚本

用法:
  # 从 CSV 导入
  python scripts/import_products.py data.csv

  # 从 JSON 导入
  python scripts/import_products.py data.json

  # 仅清洗校验不写入（干跑）
  python scripts/import_products.py data.csv --dry-run

  # 重复商品跳过（默认） / 覆盖更新
  python scripts/import_products.py data.csv --duplicate skip
  python scripts/import_products.py data.csv --duplicate update
"""
from __future__ import annotations

import asyncio
import csv
import json
import os
import sys
import argparse
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from sqlalchemy import select
from app.database import _get_sessionmaker
from app.models.category import Category
from app.models.product import Product
from product_cleaner import ProductCleaner, print_report


def load_csv(filepath: str) -> list[dict]:
    """从 CSV 加载商品数据。自动检测编码（UTF-8 / GBK）。"""
    raw = []
    encoding = "utf-8"
    try:
        with open(filepath, "r", encoding="utf-8") as f:
            f.read()
    except UnicodeDecodeError:
        encoding = "gbk"

    with open(filepath, "r", encoding=encoding) as f:
        reader = csv.DictReader(f)
        for row in reader:
            # 跳过空行
            if not any(v.strip() for v in row.values() if v):
                continue
            # 清理 key 中的 BOM 和空白
            cleaned = {k.lstrip("﻿").strip(): v for k, v in row.items()}
            raw.append(cleaned)

    print(f"  从 CSV 读取 {len(raw)} 行 (编码: {encoding})")
    return raw


def load_json(filepath: str) -> list[dict]:
    """从 JSON 加载商品数据。支持单个对象或数组。"""
    with open(filepath, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict):
        data = [data]
    print(f"  从 JSON 读取 {len(data)} 条")
    return data


def load_input(filepath: str) -> list[dict]:
    ext = Path(filepath).suffix.lower()
    if ext == ".csv":
        return load_csv(filepath)
    elif ext == ".json":
        return load_json(filepath)
    else:
        print(f"  不支持的文件格式: {ext}，请使用 .csv 或 .json")
        sys.exit(1)


async def build_category_map() -> dict[str, int]:
    """从数据库读取所有子分类，构建 名称→ID 映射。"""
    maker = _get_sessionmaker()
    async with maker() as db:
        result = await db.execute(
            select(Category).where(Category.parent_id.isnot(None))
        )
        sub_cats = result.scalars().all()
        return {c.name: c.id for c in sub_cats}


async def get_existing_products() -> tuple[set[str], dict[int, set[str]]]:
    """读取已有商品的 slug 集合和 分类→名称 映射（用于去重）。"""
    maker = _get_sessionmaker()
    async with maker() as db:
        result = await db.execute(select(Product.slug))
        slugs = {row[0] for row in result.all()}

        result2 = await db.execute(
            select(Product.category_id, Product.name)
        )
        names_by_cat: dict[int, set[str]] = {}
        for cat_id, name in result2.all():
            names_by_cat.setdefault(cat_id, set()).add(name.lower())
        return slugs, names_by_cat


async def do_import(filepath: str, duplicate: str = "skip", dry_run: bool = False):
    """执行导入流水线。"""
    print(f"\n{'='*60}")
    print(f"  商品批量导入")
    print(f"  文件: {filepath}")
    print(f"  模式: {'干跑(不写入)' if dry_run else '正式导入'}")
    print(f"  重复处理: {duplicate}")
    print(f"{'='*60}\n")

    # 1. 加载文件
    raw_list = load_input(filepath)
    if not raw_list:
        print("  ❌ 文件中无有效数据，退出")
        return

    # 2. 构建分类映射
    category_map = await build_category_map()
    print(f"  已加载 {len(category_map)} 个子分类: {', '.join(category_map.keys())}\n")

    # 3. 读取已有商品
    existing_slugs, existing_names = await get_existing_products()
    print(f"  数据库中已有 {len(existing_slugs)} 个商品\n")

    # 4. 清洗
    cleaner = ProductCleaner(category_map)
    cleaner.set_existing(existing_slugs, existing_names)
    results = cleaner.process_batch(raw_list)

    # 5. 打印报告
    print_report(results, filepath)

    if dry_run:
        print("\n  🔍 干跑模式结束，未写入数据库。去掉 --dry-run 参数进行真实导入。")
        return

    # 6. 批量写入
    maker = _get_sessionmaker()
    to_insert = [r.product for r in results if r.product and not r.skipped]

    if not to_insert:
        print("\n  ⚠️  没有可导入的数据")
        return

    async with maker() as db:
        async with db.begin():
            for p_data in to_insert:
                # 重复检测
                if duplicate == "skip":
                    exists = await db.execute(
                        select(Product).where(
                            Product.name == p_data["name"],
                            Product.category_id == p_data["category_id"],
                        )
                    )
                    if exists.scalar_one_or_none():
                        print(f"  ⏭ 跳过重复: {p_data['name']}")
                        continue
                elif duplicate == "update":
                    existing = await db.execute(
                        select(Product).where(
                            Product.name == p_data["name"],
                            Product.category_id == p_data["category_id"],
                        )
                    )
                    prod = existing.scalar_one_or_none()
                    if prod:
                        for k, v in p_data.items():
                            setattr(prod, k, v)
                        print(f"  ✏️  更新: {p_data['name']}")
                        continue

                db.add(Product(**p_data))

        # commit 由 __aexit__ 处理
        # 但如果用了 async with db.begin()，commit 需显式调用
        await db.commit()

    print(f"\n  ✅ 成功导入 {len(to_insert)} 个商品")

    # 7. 更新热卖排行榜缓存
    try:
        from app.cache.hot_ranking import HotRankingService
        await HotRankingService.init_from_db()
        print("  ✅ 热卖排行榜缓存已刷新")
    except Exception as e:
        print(f"  ⚠️  热卖排行榜刷新失败: {e}")


def main():
    parser = argparse.ArgumentParser(description="商品批量导入 + 数据清洗工具")
    parser.add_argument("file", help="CSV 或 JSON 文件路径")
    parser.add_argument("--dry-run", action="store_true", help="仅校验清洗，不写入数据库")
    parser.add_argument("--duplicate", choices=["skip", "update"], default="skip",
                        help="重复商品处理方式: skip(跳过) / update(覆盖更新)")
    args = parser.parse_args()

    if not os.path.exists(args.file):
        print(f"❌ 文件不存在: {args.file}")
        sys.exit(1)

    asyncio.run(do_import(args.file, args.duplicate, args.dry_run))


if __name__ == "__main__":
    main()
