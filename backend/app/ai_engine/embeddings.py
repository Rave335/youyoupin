from app.ai_engine.llm_factory import create_embeddings


class EmbeddingService:
    """文档和查询向量化服务。基于 Ollama bge-m3 嵌入模型。"""

    def __init__(self):
        self._model = None

    @property
    def model(self):
        if self._model is None:
            self._model = create_embeddings()
        return self._model

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        """批量将文档文本转为向量。"""
        return self.model.embed_documents(texts)

    def embed_query(self, text: str) -> list[float]:
        """将查询文本转为向量。"""
        return self.model.embed_query(text)
