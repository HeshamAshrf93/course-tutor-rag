"""All settings come from environment variables (12-factor), so the same image runs locally and on Cloud Run."""
from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Vector store. QDRANT_URL wins (Qdrant Cloud / server); otherwise an embedded store at QDRANT_PATH.
    qdrant_url: str | None = None
    qdrant_api_key: str | None = None
    qdrant_path: str = "./data/qdrant"  # ":memory:" for tests
    collection: str = "mo3ed_chunks"

    # Dense embeddings. "hash" needs no download (tests/offline), "fastembed" runs a local ONNX model,
    # "gemini" calls the Gemini embeddings API.
    embeddings: Literal["hash", "fastembed", "gemini"] = "fastembed"
    fastembed_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    gemini_embed_model: str = "models/gemini-embedding-001"

    # Answer generation. "none" = citation-only extractive answers.
    llm_provider: Literal["none", "groq", "gemini"] = "none"
    groq_api_key: str | None = None
    groq_model: str = "openai/gpt-oss-120b"
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"
    # USD per 1M tokens, used for the cost estimate in responses and traces.
    price_in_per_m: float = 0.15
    price_out_per_m: float = 0.60

    # Retrieval
    top_k: int = 4
    min_coverage: float = 0.6  # tuned on eval DEV: lowest answerable 0.67, highest off-topic 0.5
    chunk_size: int = 900
    chunk_overlap: int = 150

    # API protection
    api_keys: str = ""  # comma-separated; required unless allow_anonymous
    allow_anonymous: bool = False
    rate_limit_per_minute: int = 30
    max_upload_mb: int = 20
    max_pages: int = 400
    cors_origins: str = ""

    # Observability (Langfuse). Tracing is on only when both keys are set.
    langfuse_public_key: str | None = None
    langfuse_secret_key: str | None = None
    langfuse_host: str = Field(default="https://cloud.langfuse.com")

    @property
    def key_set(self) -> set[str]:
        return {k.strip() for k in self.api_keys.split(",") if k.strip()}


@lru_cache
def get_settings() -> Settings:
    return Settings()
