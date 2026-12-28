from __future__ import annotations

import asyncio
import logging
from collections.abc import Sequence
from dataclasses import asdict

import inngest
from pydantic import TypeAdapter

from app.domain.enums import WorkflowEvent
from app.domain.errors import AppError
from app.services.container import ServiceContainer, container
from app.services.content_purger import ContentPurger, ContentRef
from app.services.db import open_session
from app.services.repositories import DocumentRepo
from app.workflows.inngest_app import inngest_client

logger = logging.getLogger(__name__)

reference_adapter = TypeAdapter(ContentRef)


def purge(services: ServiceContainer, reference: ContentRef) -> None:
    with open_session() as session:
        ContentPurger(DocumentRepo(session), services).purge(reference)


async def request_purge(services: ServiceContainer, references: Sequence[ContentRef]) -> None:
    if not references:
        return
    try:
        await inngest_client.send(
            [
                inngest.Event(name=WorkflowEvent.PURGE_CONTENT.value, data=asdict(reference))
                for reference in references
            ]
        )
    except Exception:
        logger.exception("Could not queue the purge of %d files, running it now", len(references))
        for reference in references:
            try:
                await asyncio.to_thread(purge, services, reference)
            except AppError:
                logger.exception("Failed to purge content %s", reference.sha256)


@inngest_client.create_function(
    fn_id="RAG: Purge deleted content",
    trigger=inngest.TriggerEvent(event=WorkflowEvent.PURGE_CONTENT.value),
)
async def purge_content(ctx: inngest.Context) -> None:
    reference = reference_adapter.validate_python(ctx.event.data)
    await ctx.step.run("purge", lambda: asyncio.to_thread(purge, container, reference))
