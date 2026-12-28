from __future__ import annotations

import logging
import uuid

from fastapi import APIRouter
from fastapi.concurrency import run_in_threadpool

from app.api.dependencies import ChatServiceDep, ContainerDep
from app.api.schemas import Acknowledgement, JobStatusResponse, QueryRequest, QueryResponse
from app.domain.errors import JobError
from app.domain.scope import RetrievalScope
from app.workflows.events import send_query_cancelled_event, send_query_event

logger = logging.getLogger(__name__)

router = APIRouter(tags=["queries"])


@router.post("/query")
async def submit_query(request: QueryRequest, chats: ChatServiceDep) -> QueryResponse:
    scope = RetrievalScope(doc_id=request.doc_id, folder_id=request.folder_id)
    message = None
    if request.thread_id is not None:
        scope = await run_in_threadpool(chats.scope_of, request.thread_id)
        message = await run_in_threadpool(
            chats.ask, request.thread_id, request.question, request.replace_message_id
        )

    query_id = str(uuid.uuid4())
    try:
        event_id = await send_query_event(
            query_id=query_id,
            question=request.question,
            top_k=request.top_k,
            scope=scope,
            thread_id=request.thread_id,
            message_id=message.id if message else None,
        )
    except Exception as error:
        logger.exception("Failed to queue query")
        if message is not None:
            await run_in_threadpool(chats.withdraw, message)
        raise JobError("Your question could not be submitted. Please try again.") from error
    return QueryResponse(query_id=query_id, query_event_id=event_id)


@router.post("/query/{query_id}/cancel")
async def cancel_query(query_id: str) -> Acknowledgement:
    try:
        await send_query_cancelled_event(query_id)
    except Exception as error:
        logger.exception("Failed to cancel query %s", query_id)
        raise JobError("The request could not be stopped.") from error
    return Acknowledgement()


@router.get("/jobs/{event_id}")
def job_status(event_id: str, services: ContainerDep) -> JobStatusResponse:
    run = services.jobs.get_latest_run(event_id)
    output = run["output"]
    return JobStatusResponse(
        status=run["status"],
        output=output if isinstance(output, dict) else None,
        run_id=run["run_id"],
    )
