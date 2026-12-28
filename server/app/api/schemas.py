from __future__ import annotations

import datetime as dt
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    AliasChoices,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
)

from app.domain.enums import CitationCheck


def as_utc(value: dt.datetime) -> dt.datetime:
    return value if value.tzinfo else value.replace(tzinfo=dt.UTC)


UtcDatetime = Annotated[dt.datetime, AfterValidator(as_utc)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Filename = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class EntityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Acknowledgement(BaseModel):
    ok: bool = True


class HealthResponse(Acknowledgement):
    service: str
    env: str


class CapabilitiesResponse(BaseModel):
    malware_scanning: bool
    max_upload_mb: int
    max_folder_documents: int


class FolderInput(BaseModel):
    name: Name


class FolderResponse(EntityResponse):
    id: int
    name: str
    created_at: UtcDatetime


class DocumentUpdate(BaseModel):
    name: Filename | None = None
    folder_id: int | None = None


class DocumentResponse(EntityResponse):
    id: int
    doc_id: str
    name: str = Field(validation_alias=AliasChoices("source_filename", "name"))
    status: str
    size_bytes: int
    ingested_chunks: int
    folder_id: int | None
    created_at: UtcDatetime


class QueryRequest(BaseModel):
    question: Question
    top_k: int = Field(default=6, ge=1, le=20)
    doc_id: str | None = None
    folder_id: int | None = None
    thread_id: int | None = None
    replace_message_id: int | None = None


class QueryResponse(BaseModel):
    query_id: str
    query_event_id: str


class JobStatusResponse(BaseModel):
    status: str
    output: dict[str, Any] | None = None
    run_id: str | None = None


class Citation(BaseModel):
    chunk_id: str
    source: str
    quote: str = ""
    page_number: int | None = None
    verification: CitationCheck | None = None


class AgenticResult(BaseModel):
    intent: Literal["qa", "summarize", "extract", "clarify"]
    answer: str = ""
    citations: list[Citation] = []
    sources: list[str] = []
    needs_clarification: bool = False
    clarifying_question: str | None = None
    reaction: str | None = None
    message_id: int | None = None
    num_contexts: int = 0


class ChatThreadCreate(BaseModel):
    title: Name | None = None
    folder_id: int | None = None
    document_id: int | None = None
    parent_id: int | None = None
    is_starred: bool = False


class ChatThreadUpdate(BaseModel):
    title: Name | None = None
    is_starred: bool | None = None


class ReactionCreate(BaseModel):
    emoji: str = Field(min_length=1, max_length=16)


class Reaction(BaseModel):
    emoji: str
    count: int
    user_reacted: bool = False


class ChatMessageResponse(EntityResponse):
    id: int
    role: str
    content: str
    citations: list[Citation] | None = None
    reactions: list[Reaction] | None = None
    created_at: UtcDatetime


class ChatThreadSummary(EntityResponse):
    id: int
    title: str
    is_starred: bool
    folder_id: int | None
    document_id: int | None
    parent_id: int | None
    created_at: UtcDatetime
    updated_at: UtcDatetime


class ChatThreadResponse(ChatThreadSummary):
    messages: list[ChatMessageResponse]
