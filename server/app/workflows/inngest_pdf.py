from __future__ import annotations

import asyncio
import uuid
from typing import Any, cast

import inngest
from pydantic import BaseModel
from qdrant_client.models import PointStruct

from app.domain.enums import DocumentStatus, WorkflowEvent
from app.services.chunking import PageChunk
from app.services.container import ServiceContainer, container
from app.services.content_purger import ContentPurger, ContentRef
from app.services.db import open_session
from app.services.repositories import DocumentRepo
from app.settings import settings
from app.workflows.failures import fail_fast_on_account_errors
from app.workflows.inngest_app import inngest_client

EMBED_BATCH_SIZE = 100


class PdfSource(BaseModel):
    doc_id: str
    pdf_path: str
    source_id: str
    sha256: str


class PdfIngestion:
    def __init__(self, source: PdfSource, services: ServiceContainer = container) -> None:
        self.source = source
        self.services = services

    async def load_and_chunk(self) -> list[dict[str, Any]]:
        await asyncio.to_thread(self.set_status, DocumentStatus.PROCESSING)
        chunks = await self.services.chunker.load_and_chunk(self.source.pdf_path)
        return cast(list[dict[str, Any]], chunks)

    def embed_and_upsert(self, chunks: list[PageChunk]) -> int:
        for start in range(0, len(chunks), EMBED_BATCH_SIZE):
            batch = chunks[start : start + EMBED_BATCH_SIZE]
            with fail_fast_on_account_errors():
                vectors = self.services.embedder.embed([chunk["text"] for chunk in batch])
            self.services.vector_store.upsert(
                [
                    self._to_point(start + offset, chunk, vector)
                    for offset, (chunk, vector) in enumerate(zip(batch, vectors, strict=True))
                ]
            )
        return len(chunks)

    def complete(self, chunk_count: int) -> None:
        is_kept = self.set_status(DocumentStatus.INGESTED, chunk_count)
        if is_kept and settings.delete_pdf_after_ingest:
            self.services.storage.delete(self.source.pdf_path)

    def fail(self) -> None:
        self.set_status(DocumentStatus.FAILED)

    def set_status(self, status: DocumentStatus, chunk_count: int | None = None) -> bool:
        with open_session() as session:
            documents = DocumentRepo(session)
            if documents.set_status(self.source.doc_id, status, chunk_count):
                return True
            reference = ContentRef(self.source.sha256, self.source.pdf_path)
            ContentPurger(documents, self.services).purge(reference)
            return False

    def _to_point(self, index: int, chunk: PageChunk, vector: list[float]) -> PointStruct:
        return PointStruct(
            id=str(uuid.uuid5(uuid.NAMESPACE_URL, f"{self.source.doc_id}:{index}")),
            vector=vector,
            payload={
                "doc_id": self.source.doc_id,
                "source": self.source.source_id,
                "sha256": self.source.sha256,
                "chunk_index": index,
                "text": chunk["text"],
                "page_number": chunk["page_number"],
            },
        )


@inngest_client.create_function(
    fn_id="RAG: Ingest PDF (Postgres + Qdrant)",
    trigger=inngest.TriggerEvent(event=WorkflowEvent.INGEST_PDF.value),
    retries=1,
)
async def inngest_pdf(ctx: inngest.Context) -> dict[str, Any]:
    ingestion = PdfIngestion(PdfSource.model_validate(ctx.event.data))
    try:
        chunks = await ctx.step.run("load-and-chunk", ingestion.load_and_chunk)
        count = await ctx.step.run(
            "embed-and-upsert",
            lambda: asyncio.to_thread(ingestion.embed_and_upsert, cast(list[PageChunk], chunks)),
        )
        await ctx.step.run("mark-ingested", lambda: asyncio.to_thread(ingestion.complete, count))
    except Exception:
        await asyncio.to_thread(ingestion.fail)
        raise
    return {"doc_id": ingestion.source.doc_id, "ingested": count}
