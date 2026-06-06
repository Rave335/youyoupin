"""RAG 流水线 - LangChain LCEL 构建检索增强生成链。"""
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnablePassthrough

from app.ai_engine.llm_factory import create_llm
from app.ai_engine.retriever import HybridRetriever
from app.ai_engine.prompts import SYSTEM_PROMPT


class RAGChain:
    """RAG 对话链，支持流式输出。"""

    def __init__(self):
        self._llm = None
        self.retriever = HybridRetriever()
        self.prompt = ChatPromptTemplate.from_messages([
            ("system", SYSTEM_PROMPT),
            ("human", "{question}"),
        ])

    @property
    def llm(self):
        if self._llm is None:
            self._llm = create_llm()
        return self._llm

    def _format_docs(self, docs: list[dict]) -> str:
        if not docs:
            return "（暂无相关知识）"
        parts = []
        # 去重：同一文档的多个 chunk 合并展示
        seen_titles: set[str] = set()
        for i, doc in enumerate(docs, 1):
            meta = doc.get("metadata", {})
            title = meta.get("title", "未知")
            content = doc.get("document", "")
            chunk_idx = meta.get("chunk_index")
            chunk_total = meta.get("chunk_count")

            label = title
            if chunk_total is not None and chunk_total > 1:
                label = f"{title}（片段{chunk_idx + 1}/{chunk_total}）"

            if title in seen_titles:
                # 同一文档的额外 chunk，简化标注
                parts.append(f"[{i}] {label}\n{content}")
            else:
                seen_titles.add(title)
                parts.append(f"[{i}] {label}\n{content}")
        return "\n\n".join(parts)

    async def query(self, question: str, history: str = "", collection: str | None = None):
        """流式查询。返回 AsyncGenerator[str]。"""
        docs = self.retriever.retrieve(question, collection, top_k=5)
        context = self._format_docs(docs)

        chain = (
            {"context": lambda _: context, "history": lambda _: history, "question": RunnablePassthrough()}
            | self.prompt
            | self.llm
            | StrOutputParser()
        )

        async for chunk in chain.astream(question):
            yield chunk
