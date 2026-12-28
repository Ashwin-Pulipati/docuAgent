import datetime as dt
from typing import Optional

from sqlalchemy import Column
from sqlmodel import JSON, Field, Relationship, SQLModel

from app.domain.enums import DocumentStatus


def utc_now() -> dt.datetime:
    return dt.datetime.now(dt.UTC)


class Folder(SQLModel, table=True):
    __tablename__: str = "folders"

    id: int | None = Field(default=None, primary_key=True)
    name: str
    created_at: dt.datetime = Field(default_factory=utc_now)


class Document(SQLModel, table=True):
    __tablename__: str = "documents"

    id: int | None = Field(default=None, primary_key=True)
    doc_id: str = Field(index=True, unique=True)
    source_filename: str
    sha256: str = Field(index=True)

    storage_path: str
    size_bytes: int

    status: str = Field(default=DocumentStatus.UPLOADED.value)
    ingested_chunks: int = Field(default=0)

    folder_id: int | None = Field(default=None, foreign_key="folders.id", index=True)

    created_at: dt.datetime = Field(default_factory=utc_now)


class ChatThread(SQLModel, table=True):
    __tablename__: str = "chat_threads"

    id: int | None = Field(default=None, primary_key=True)
    title: str

    folder_id: int | None = Field(default=None, foreign_key="folders.id", index=True)

    document_id: int | None = Field(default=None, foreign_key="documents.id", index=True)
    document: Document | None = Relationship()

    parent_id: int | None = Field(default=None, foreign_key="chat_threads.id", index=True)
    parent: Optional["ChatThread"] = Relationship(
        sa_relationship_kwargs={"remote_side": "ChatThread.id"},
    )

    is_starred: bool = Field(default=False)

    messages: list["ChatMessage"] = Relationship(
        sa_relationship_kwargs={"order_by": "ChatMessage.id"},
    )

    created_at: dt.datetime = Field(default_factory=utc_now)
    updated_at: dt.datetime = Field(default_factory=utc_now)


class ChatMessage(SQLModel, table=True):
    __tablename__: str = "chat_messages"

    id: int | None = Field(default=None, primary_key=True)

    thread_id: int = Field(foreign_key="chat_threads.id", index=True)

    role: str
    content: str
    citations: list[dict] | None = Field(default=None, sa_column=Column(JSON))
    reactions: list[dict] | None = Field(default=None, sa_column=Column(JSON))

    created_at: dt.datetime = Field(default_factory=utc_now)
