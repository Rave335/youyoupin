import math
from collections import defaultdict

from app.ai_engine.embeddings import EmbeddingService
from app.ai_engine.vector_store import VectorStoreService
from app.config import settings


class BM25Scorer:
    """简易 BM25 关键词检索器。"""

    def __init__(self, corpus: list[str]):
        self.k1 = 1.5
        self.b = 0.75
        self.corpus = corpus
        self.doc_count = len(corpus)
        self.avgdl = sum(len(d) for d in corpus) / max(self.doc_count, 1)
        self.idf: dict[str, float] = {}
        self._build_index()

    def _tokenize(self, text: str) -> list[str]:
        import re
        tokens = []
        for word in re.findall(r"[一-鿿]|[a-zA-Z0-9]+", text.lower()):
            if len(word) == 1 and '一' <= word <= '鿿':
                tokens.append(word)
            else:
                tokens.append(word)
        return tokens

    def _build_index(self):
        df = defaultdict(int)
        for doc in self.corpus:
            seen = set()
            for token in self._tokenize(doc):
                if token not in seen:
                    df[token] += 1
                    seen.add(token)
        for token, count in df.items():
            self.idf[token] = math.log(1 + (self.doc_count - count + 0.5) / (count + 0.5))

    def score(self, query: str) -> list[float]:
        query_tokens = self._tokenize(query)
        scores = []
        for doc in self.corpus:
            doc_tokens = self._tokenize(doc)
            doc_len = len(doc_tokens)
            tf = defaultdict(int)
            for t in doc_tokens:
                tf[t] += 1
            score = 0.0
            for token in query_tokens:
                idf = self.idf.get(token, 0)
                t = tf.get(token, 0)
                score += idf * (t * (self.k1 + 1)) / (t + self.k1 * (1 - self.b + self.b * doc_len / max(self.avgdl, 1)))
            scores.append(score)
        return scores


class HybridRetriever:
    """混合检索：向量语义搜索 + BM25 关键词搜索，RRF 融合排序。"""

    def __init__(self):
        self.embedding_service = EmbeddingService()
        self.vector_store = VectorStoreService()

    @staticmethod
    def _doc_id_to_int(doc_id: str) -> int:
        """将 chunk ID (如 '3_0') 转为数字用于 RRF 排序。"""
        if doc_id.isdigit():
            return int(doc_id)
        # 取 _ 之前的 doc_id 部分做 hash
        parts = doc_id.split("_")
        return int(parts[0]) if parts[0].isdigit() else hash(doc_id) % 100000

    @staticmethod
    def _rrf_fusion(vector_results: list[dict], bm25_scores: list[tuple[int, float]], k: int = 60) -> list[int]:
        rrf_scores: dict[int, float] = {}
        for rank, doc in enumerate(vector_results):
            doc_key = HybridRetriever._doc_id_to_int(doc["id"])
            rrf_scores[doc_key] = rrf_scores.get(doc_key, 0) + 1.0 / (k + rank + 1)
        for rank, (idx, _) in enumerate(bm25_scores):
            rrf_scores[idx] = rrf_scores.get(idx, 0) + 1.0 / (k + rank + 1)
        return sorted(rrf_scores, key=lambda x: rrf_scores[x], reverse=True)

    def retrieve(self, query: str, collection_name: str | None = None, top_k: int = 5) -> list[dict]:
        collection = collection_name or settings.CHROMA_COLLECTION + "_faq"
        query_embedding = self.embedding_service.embed_query(query)
        vector_results = self.vector_store.search(collection, query_embedding, min(top_k * 2, 10))

        if not vector_results:
            for alt in ["faq", "product", "policy", "account"]:
                alt_col = f"{settings.CHROMA_COLLECTION}_{alt}"
                if alt_col == collection:
                    continue
                vector_results = self.vector_store.search(alt_col, query_embedding, top_k)
                if vector_results:
                    break

        if not vector_results:
            return []

        corpus = [doc.get("document", "") for doc in vector_results]
        bm25_scores = []
        if corpus:
            bm25 = BM25Scorer(corpus)
            scores = bm25.score(query)
            bm25_scores = [(i, s) for i, s in enumerate(scores)]
            bm25_scores.sort(key=lambda x: x[1], reverse=True)

        fused_ids = self._rrf_fusion(vector_results, bm25_scores[:top_k])

        id_to_doc = {}
        for doc in vector_results:
            key = self._doc_id_to_int(doc["id"])
            id_to_doc[key] = doc

        result = []
        for fused_id in fused_ids[:top_k]:
            if fused_id in id_to_doc:
                result.append(id_to_doc[fused_id])
        return result
