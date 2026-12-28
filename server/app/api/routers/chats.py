from __future__ import annotations

from fastapi import APIRouter

from app.api.dependencies import ChatServiceDep
from app.api.schemas import (
    Acknowledgement,
    ChatMessageResponse,
    ChatThreadCreate,
    ChatThreadResponse,
    ChatThreadSummary,
    ChatThreadUpdate,
    ReactionCreate,
)

router = APIRouter(prefix="/chats", tags=["chats"])


@router.get("", response_model=list[ChatThreadSummary])
def list_chats(
    service: ChatServiceDep, folder_id: int | None = None, document_id: int | None = None
):
    return service.list_threads(folder_id, document_id)


@router.post("", response_model=ChatThreadSummary)
def create_chat(request: ChatThreadCreate, service: ChatServiceDep):
    return service.create(**request.model_dump())


@router.get("/{thread_id}", response_model=ChatThreadResponse)
def get_chat(thread_id: int, service: ChatServiceDep):
    return service.get(thread_id)


@router.patch("/{thread_id}", response_model=ChatThreadSummary)
def update_chat(thread_id: int, request: ChatThreadUpdate, service: ChatServiceDep):
    return service.update(thread_id, request.title, request.is_starred)


@router.delete("/{thread_id}")
def delete_chat(thread_id: int, service: ChatServiceDep) -> Acknowledgement:
    service.delete(thread_id)
    return Acknowledgement()


@router.post("/messages/{message_id}/reaction", response_model=ChatMessageResponse)
def toggle_reaction(message_id: int, request: ReactionCreate, service: ChatServiceDep):
    return service.react(message_id, request.emoji)
