from app.config import settings


def create_llm():
    """Create LLM instance. Supports Ollama and OpenAI."""
    from langchain_ollama import ChatOllama
    return ChatOllama(
        model=settings.LLM_MODEL,
        base_url=settings.OLLAMA_BASE_URL,
        temperature=0.7,
    )


def create_embeddings():
    """Create embeddings model."""
    from langchain_ollama import OllamaEmbeddings
    return OllamaEmbeddings(
        model=settings.EMBEDDING_MODEL,
        base_url=settings.OLLAMA_BASE_URL,
    )
