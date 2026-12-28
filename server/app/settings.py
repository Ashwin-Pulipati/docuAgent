from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "docagent_rag"
    env: str = "dev"
    log_level: str = "INFO"
    cors_origins: str = "*"

    uploads_dir: str = "data/uploads"
    delete_pdf_after_ingest: bool = False
    max_upload_mb: int = 25
    max_folder_documents: int = 10
    max_folder_mb: int = 2048

    inngest_app_id: str = "docu_agent"
    inngest_api_base: str = "http://127.0.0.1:8288/v1"

    openai_api_key: str = ""
    embed_model: str = "text-embedding-3-large"
    embed_dim: int = 3072
    chat_model: str = "gpt-4o-mini"
    vision_model: str = "gpt-4o-mini"

    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str = ""
    qdrant_collection: str = "docs"

    default_top_k: int = 6

    database_url: str = ""

    enable_malware_scanning: bool = True
    clamav_host: str = "localhost"
    clamav_port: int = 3310

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def max_folder_bytes(self) -> int:
        return self.max_folder_mb * 1024 * 1024


settings = Settings()
