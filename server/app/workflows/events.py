from __future__ import annotations

from collections.abc import Sequence

import inngest

from app.domain.enums import WorkflowEvent
from app.domain.scope import RetrievalScope
from app.services.models import Document
from app.workflows.inngest_app import inngest_client


async def send_ingest_events(documents: Sequence[Document]) -> None:
    if not documents:
        return
    await inngest_client.send(
        [
            inngest.Event(
                name=WorkflowEvent.INGEST_PDF.value,
                data={
                    "doc_id": document.doc_id,
                    "pdf_path": document.storage_path,
                    "source_id": document.source_filename,
                    "sha256": document.sha256,
                },
            )
            for document in documents
        ]
    )


async def send_query_event(
    *,
    query_id: str,
    question: str,
    top_k: int,
    scope: RetrievalScope,
    thread_id: int | None,
    message_id: int | None,
) -> str:
    [event_id] = await inngest_client.send(
        inngest.Event(
            name=WorkflowEvent.AGENT_QUERY.value,
            data={
                "query_id": query_id,
                "question": question,
                "top_k": top_k,
                "doc_id": scope.doc_id,
                "folder_id": scope.folder_id,
                "thread_id": thread_id,
                "message_id": message_id,
            },
        )
    )
    return event_id


async def send_query_cancelled_event(query_id: str) -> None:
    await inngest_client.send(
        inngest.Event(name=WorkflowEvent.AGENT_QUERY_CANCELLED.value, data={"query_id": query_id})
    )
