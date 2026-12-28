from __future__ import annotations

from functools import cached_property

from app.services.chunking import PdfChunker
from app.services.embeddings import OpenAIEmbedder
from app.services.jobs_client import InngestJobsClient
from app.services.scanner import FileScanner
from app.services.storage import LocalStorage
from app.services.vector_store import QdrantVectorStore
from app.services.vision import VisionService
from app.settings import Settings, settings


class ServiceContainer:
    def __init__(self, config: Settings) -> None:
        self.config = config

    @cached_property
    def storage(self) -> LocalStorage:
        return LocalStorage(self.config.uploads_dir)

    @cached_property
    def scanner(self) -> FileScanner:
        return FileScanner(
            host=self.config.clamav_host,
            port=self.config.clamav_port,
            enabled=self.config.enable_malware_scanning,
        )

    @cached_property
    def jobs(self) -> InngestJobsClient:
        return InngestJobsClient(self.config.inngest_api_base)

    @cached_property
    def embedder(self) -> OpenAIEmbedder:
        return OpenAIEmbedder(api_key=self.config.openai_api_key, model=self.config.embed_model)

    @cached_property
    def chunker(self) -> PdfChunker:
        return PdfChunker(
            VisionService(api_key=self.config.openai_api_key, model=self.config.vision_model)
        )

    @cached_property
    def vector_store(self) -> QdrantVectorStore:
        return QdrantVectorStore(
            url=self.config.qdrant_url,
            api_key=self.config.qdrant_api_key or None,
            collection=self.config.qdrant_collection,
            dim=self.config.embed_dim,
        )


container = ServiceContainer(settings)
