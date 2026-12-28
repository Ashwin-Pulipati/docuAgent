from __future__ import annotations

from dataclasses import dataclass

MULTI_DOCUMENT_CONTEXT = 12


@dataclass(frozen=True)
class RetrievalScope:
    doc_id: str | None = None
    folder_id: int | None = None

    @property
    def description(self) -> str:
        if self.doc_id:
            return "one document"
        return "a folder of documents" if self.folder_id else "their entire document library"

    def context_size(self, top_k: int) -> int:
        return top_k if self.doc_id else max(top_k, MULTI_DOCUMENT_CONTEXT)
