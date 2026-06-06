from app.config import settings


def create_llm():
    """创建 LLM 实例。支持 Ollama 本地部署 和 DeepSeek API。"""
    provider = settings.LLM_PROVIDER

    if provider == "deepseek":
        from langchain_openai import ChatOpenAI

        api_key = settings.DEEPSEEK_API_KEY
        if not api_key:
            raise RuntimeError(
                "DEEPSEEK_API_KEY 未配置，请在 .env 文件中设置 DEEPSEEK_API_KEY=sk-xxx"
            )
        return ChatOpenAI(
            model=settings.DEEPSEEK_MODEL,
            api_key=api_key,
            base_url=settings.DEEPSEEK_BASE_URL,
            temperature=0.7,
            timeout=60,
            max_retries=2,
        )

    if provider == "ollama":
        from langchain_ollama import ChatOllama

        return ChatOllama(
            model=settings.OLLAMA_MODEL,
            base_url=settings.OLLAMA_BASE_URL,
            temperature=0.7,
        )

    raise ValueError(f"不支持的 LLM_PROVIDER: {provider}，可选: deepseek / ollama")


def create_embeddings():
    """创建嵌入模型（仅 Ollama 本地）。"""
    from langchain_ollama import OllamaEmbeddings

    return OllamaEmbeddings(
        model=settings.EMBEDDING_MODEL,
        base_url=settings.OLLAMA_BASE_URL,
    )
