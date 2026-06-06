import chromadb
from chromadb.config import Settings as ChromaSettings
from app.config import settings


class VectorStoreService:
    """Chroma 向量存储服务。HTTP 客户端连接 Docker chroma 服务。"""

    def __init__(self):
        self._client = None

    @property
    def client(self):
        if self._client is None:
            self._client = chromadb.HttpClient(
                host=settings.CHROMA_HOST,
                port=settings.CHROMA_PORT,
                settings=ChromaSettings(anonymized_telemetry=False),
            )
        return self._client

    def get_or_create(self, name: str):
        return self.client.get_or_create_collection(
            name=name,
            metadata={"hnsw:space": "cosine"},
        )

    def add_embeddings(
        self,
        collection_name: str,
        embeddings: list[list[float]],
        metadatas: list[dict],
        ids: list[str],
    ):
        collection = self.get_or_create(collection_name)
        collection.upsert(embeddings=embeddings, metadatas=metadatas, ids=ids)

    def search(
        self,
        collection_name: str,
        query_embedding: list[float],
        top_k: int = 5,
    ) -> list[dict]:
        """向量相似度检索。返回 [{"id", "metadata", "document", "distance"}, ...]."""
        collection = self.get_or_create(collection_name)
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k,
        )
        docs = []
        if results["ids"] and results["ids"][0]:
            for i, doc_id in enumerate(results["ids"][0]):
                docs.append({
                    "id": doc_id,
                    "metadata": results["metadatas"][0][i] if results["metadatas"] else {},
                    "document": results["documents"][0][i] if results["documents"] else "",
                    "distance": results["distances"][0][i] if results["distances"] else 0,
                })
        return docs

    def delete_collection(self, name: str):
        try:
            self.client.delete_collection(name)
        except Exception:
            pass

    def count(self, name: str) -> int:
        try:
            collection = self.client.get_collection(name)
            return collection.count()
        except Exception:
            return 0
