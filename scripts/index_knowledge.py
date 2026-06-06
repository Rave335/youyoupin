"""知识库索引脚本 - 从 MySQL knowledge_doc 表读取文档，语义分块后写入 Chroma 向量库。需先运行 seed_knowledge.py，并确保 Chroma 服务已启动。"""
import asyncio
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
from app.ai_engine.embeddings import EmbeddingService
from app.ai_engine.semantic_chunker import SemanticChunker
from app.ai_engine.text_cleaner import TextCleaner
from app.ai_engine.vector_store import VectorStoreService
from app.config import settings

DATABASE_URL = "mysql+aiomysql://root:root@localhost:3307/ecommerce"


async def main():
    engine = create_async_engine(DATABASE_URL)

    embedding_service = EmbeddingService()
    chunker = SemanticChunker()
    cleaner = TextCleaner()
    vector_store = VectorStoreService()

    async with engine.begin() as conn:
        result = await conn.execute(
            text("SELECT id, title, content, category FROM knowledge_doc WHERE is_active = 1")
        )
        rows = result.fetchall()

    if not rows:
        print("No knowledge documents found. Run seed_knowledge.py first.")
        await engine.dispose()
        return

    print(f"Found {len(rows)} documents. Running semantic chunking...")

    # 按 category 分组，不同 category 写入不同 collection
    by_cat: dict[str, list] = {}
    for row in rows:
        cat = row.category or "faq"
        by_cat.setdefault(cat, []).append({
            "id": str(row.id),
            "title": row.title,
            "content": row.content,
        })

    # 清理旧 collection
    for cat in by_cat:
        collection_name = f"{settings.CHROMA_COLLECTION}_{cat}"
        vector_store.delete_collection(collection_name)

    total_chunks = 0
    for cat, docs in by_cat.items():
        all_texts: list[str] = []
        all_metadatas: list[dict] = []
        all_ids: list[str] = []

        for doc in docs:
            full_text = f"{doc['title']}\n{doc['content']}"
            clean_text = cleaner.clean(full_text)
            chunks = chunker.split(clean_text)

            for chunk in chunks:
                chunk_id = f"{doc['id']}_{chunk['index']}"
                all_texts.append(chunk["content"])
                all_metadatas.append({
                    "doc_id": doc["id"],
                    "title": doc["title"],
                    "chunk_index": chunk["index"],
                    "chunk_count": len(chunks),
                })
                all_ids.append(chunk_id)

        if not all_texts:
            continue

        # 批量向量化 + 写入
        print(f"  Embedding {len(all_texts)} chunks for '{cat}'...")
        embeddings = embedding_service.embed_documents(all_texts)

        collection_name = f"{settings.CHROMA_COLLECTION}_{cat}"
        vector_store.add_embeddings(collection_name, embeddings, all_metadatas, all_ids)
        total_chunks += len(all_texts)
        print(f"  Collection '{collection_name}': {len(all_texts)} chunks (from {len(docs)} docs)")

    await engine.dispose()
    print(f"Done. {total_chunks} total chunks indexed.")


if __name__ == "__main__":
    asyncio.run(main())
