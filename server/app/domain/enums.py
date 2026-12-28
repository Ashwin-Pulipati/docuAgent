from __future__ import annotations

from enum import StrEnum


class DocumentStatus(StrEnum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    INGESTED = "ingested"
    FAILED = "failed"


class MessageRole(StrEnum):
    USER = "user"
    AGENT = "agent"


class CitationCheck(StrEnum):
    VERIFIED = "verified"
    IMAGE = "image"
    UNVERIFIED = "unverified"


class WorkflowEvent(StrEnum):
    INGEST_PDF = "rag/inngest_pdf"
    PURGE_CONTENT = "rag/purge_content"
    AGENT_QUERY = "rag/agent_query"
    AGENT_QUERY_CANCELLED = "rag/agent_query.cancelled"
