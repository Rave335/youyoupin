"""语义分块器 — 基于句子嵌入相似度进行自适应文档切分。

算法：
1. 按中文标点将文档拆为句子序列
2. 对每个句子计算 embedding
3. 计算相邻句组间的余弦相似度
4. 在相似度低于百分位阈值的语义转折点切分
5. 合并过短 chunk，拆分过长 chunk
"""
import re
import math

from app.ai_engine.embeddings import EmbeddingService


class SemanticChunker:
    """基于句子嵌入相似度的语义分块器。"""

    def __init__(
        self,
        min_chunk_size: int = 80,        # 最小 chunk 字符数
        max_chunk_size: int = 800,       # 最大 chunk 字符数
        split_percentile: float = 0.30,  # 相似度低于此分位即切分 (0~1)
        window_size: int = 2,            # 比较时合并相邻 N 句计算相似度
    ):
        self.min_chunk_size = min_chunk_size
        self.max_chunk_size = max_chunk_size
        self.split_percentile = split_percentile
        self.window_size = window_size
        self.embedding_service = EmbeddingService()

    # ------------------------------------------------------------------
    # 公开入口
    # ------------------------------------------------------------------
    def split(self, text: str) -> list[dict]:
        """将文本切分为语义块。返回 [{"content": str, "index": int}, ...]"""
        sentences = self._split_sentences(text)
        if len(sentences) <= 1:
            return [{"content": text.strip(), "index": 0}] if text.strip() else []

        chunks = self._semantic_split(sentences)
        chunks = self._merge_short(chunks)
        chunks = self._split_long(chunks)
        return [{"content": c, "index": i} for i, c in enumerate(chunks)]

    # ------------------------------------------------------------------
    # 句子拆分
    # ------------------------------------------------------------------
    def _split_sentences(self, text: str) -> list[str]:
        """按中英文标点切分句子，保留标点附在前句末尾。"""
        # 切分点：。！？；\n . ! ? ; 后跟空格或换行
        pattern = re.compile(r'(?<=[。！？；\.\!\?\;])\s*')
        raw = pattern.split(text)
        # 过滤纯空白句
        sentences = [s.strip() for s in raw if s.strip()]
        if not sentences:
            return [text.strip()]
        return sentences

    # ------------------------------------------------------------------
    # 语义切分核心
    # ------------------------------------------------------------------
    def _semantic_split(self, sentences: list[str]) -> list[str]:
        """基于句子嵌入相似度找到切分点，返回 chunk 文本列表。"""
        # 计算每个句子的嵌入
        embeddings = self.embedding_service.embed_documents(sentences)

        # 计算相邻句组相似度
        similarities = self._compute_adjacent_similarities(embeddings)

        if not similarities:
            return ["".join(sentences)]

        # 找到切分阈值
        threshold = self._find_threshold(similarities)

        # 标记切分点
        breakpoints = set()
        for i, sim in enumerate(similarities):
            if sim < threshold:
                breakpoints.add(i)  # 在 sentence[i] 和 sentence[i+1] 之间切

        # 按切分点聚合句子
        chunks: list[str] = []
        start = 0
        for i, _sent in enumerate(sentences):
            if i in breakpoints:
                chunks.append("".join(sentences[start:i + 1]))
                start = i + 1
        if start < len(sentences):
            chunks.append("".join(sentences[start:]))

        return chunks

    def _compute_adjacent_similarities(self, embeddings: list[list[float]]) -> list[float]:
        """计算相邻句组之间的余弦相似度序列。"""
        sims = []
        for i in range(len(embeddings) - 1):
            left = embeddings[i]
            right = embeddings[i + 1]

            # 窗口聚合：取前后 window_size 句的均值向量比较
            if self.window_size > 1:
                left_start = max(0, i - self.window_size + 1)
                left_vecs = embeddings[left_start:i + 1]
                left = self._mean_vector(left_vecs)

                right_end = min(len(embeddings), i + 1 + self.window_size)
                right_vecs = embeddings[i + 1:right_end]
                right = self._mean_vector(right_vecs)

            sims.append(self._cosine_similarity(left, right))
        return sims

    def _find_threshold(self, similarities: list[float]) -> float:
        """使用百分位法确定切分阈值。低于此值的相似度视为语义转折点。"""
        sorted_sims = sorted(similarities)
        idx = max(0, int(len(sorted_sims) * self.split_percentile))
        # 保底阈值：相似度不低于 0.3，避免过度切分
        base = sorted_sims[idx] if sorted_sims else 0.5
        return max(base, 0.30)

    # ------------------------------------------------------------------
    # 合并 & 拆分
    # ------------------------------------------------------------------
    def _merge_short(self, chunks: list[str]) -> list[str]:
        """将过短 chunk 合并到前一个 chunk。"""
        if len(chunks) <= 1:
            return chunks
        merged = []
        for chunk in chunks:
            if merged and len(chunk) < self.min_chunk_size:
                merged[-1] += chunk
            else:
                merged.append(chunk)
        return merged

    def _split_long(self, chunks: list[str]) -> list[str]:
        """将过长 chunk 按句子二次切分。"""
        result = []
        for chunk in chunks:
            if len(chunk) <= self.max_chunk_size:
                result.append(chunk)
            else:
                # 过长则按句子对半分
                sentences = self._split_sentences(chunk)
                mid = len(sentences) // 2
                left = "".join(sentences[:mid])
                right = "".join(sentences[mid:])
                result.append(left)
                result.append(right)
        return result

    # ------------------------------------------------------------------
    # 向量工具
    # ------------------------------------------------------------------
    @staticmethod
    def _cosine_similarity(a: list[float], b: list[float]) -> float:
        dot = sum(x * y for x, y in zip(a, b))
        norm_a = math.sqrt(sum(x * x for x in a))
        norm_b = math.sqrt(sum(x * x for x in b))
        if norm_a == 0 or norm_b == 0:
            return 0.0
        return dot / (norm_a * norm_b)

    @staticmethod
    def _mean_vector(vecs: list[list[float]]) -> list[float]:
        n = len(vecs)
        dim = len(vecs[0])
        return [sum(v[i] for v in vecs) / n for i in range(dim)]
