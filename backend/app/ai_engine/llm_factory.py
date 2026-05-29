from app.config import settings


def create_llm():
    """创建 LLM 实例。支持 Ollama 和 OpenAI。"""
    from langchain_ollama import ChatOllama
    return ChatOllama(
        model=settings.LLM_MODEL,
        base_url=settings.OLLAMA_BASE_URL,
        temperature=0.7,
    )


def create_embeddings():
    """创建嵌入模型。"""
    from langchain_ollama import OllamaEmbeddings
    return OllamaEmbeddings(
        model=settings.EMBEDDING_MODEL,
        base_url=settings.OLLAMA_BASE_URL,
    )
