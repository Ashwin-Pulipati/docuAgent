from __future__ import annotations

from functools import partial
from typing import Any, cast

import inngest

from app.api.schemas import AgenticResult
from app.domain.enums import WorkflowEvent
from app.domain.scope import RetrievalScope
from app.rag.passages import Turn
from app.rag.pipeline import AMBIGUOUS_MESSAGE, Query, RagPipeline
from app.rag.retrieval import RetrievalService
from app.services.chat_service import ChatService
from app.services.container import container
from app.services.db import open_session
from app.settings import settings
from app.workflows.inngest_app import inngest_client
from app.workflows.inngest_steps import InngestSteps

pipeline = RagPipeline(RetrievalService(container))


class QueryRun:
    def __init__(self, ctx: inngest.Context) -> None:
        self.data = cast(dict[str, Any], ctx.event.data)
        self.steps = InngestSteps(ctx)
        self.thread_id: int | None = self.data.get("thread_id")
        self.message_id: int | None = self.data.get("message_id")

    async def execute(self) -> dict[str, Any]:
        query = Query(
            question=str(self.data.get("question") or "").strip(),
            scope=RetrievalScope(
                doc_id=self.data.get("doc_id"), folder_id=self.data.get("folder_id")
            ),
            top_k=int(self.data.get("top_k") or settings.default_top_k),
            history=await self.steps.run("recall-conversation", self._recall),
        )
        result = await pipeline.run(query, self.steps)
        result.message_id = await self.steps.run("save-answer", partial(self._save, result))
        return result.model_dump(mode="json")

    def _recall(self) -> list[Turn]:
        if self.thread_id is None or self.message_id is None:
            return []
        with open_session() as session:
            return ChatService(session).recall(self.thread_id, self.message_id)

    def _save(self, result: AgenticResult) -> int | None:
        if self.thread_id is None:
            return None
        content = (
            result.clarifying_question or result.answer or AMBIGUOUS_MESSAGE
            if result.needs_clarification
            else result.answer
        )
        with open_session() as session:
            return ChatService(session).answer(
                self.thread_id,
                content,
                [citation.model_dump(mode="json") for citation in result.citations],
                result.reaction,
            )


@inngest_client.create_function(
    fn_id="RAG: Agent Query (Grounded + Cited)",
    trigger=inngest.TriggerEvent(event=WorkflowEvent.AGENT_QUERY.value),
    retries=0,
    cancel=[
        inngest.Cancel(
            event=WorkflowEvent.AGENT_QUERY_CANCELLED.value,
            if_exp="event.data.query_id == async.data.query_id",
        )
    ],
)
async def agent_query(ctx: inngest.Context) -> dict[str, Any]:
    return await QueryRun(ctx).execute()
