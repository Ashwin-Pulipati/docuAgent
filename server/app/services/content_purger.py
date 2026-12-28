from __future__ import annotations

from dataclasses import dataclass

from app.services.container import ServiceContainer
from app.services.repositories import DocumentRepo


@dataclass(frozen=True)
class ContentRef:
    sha256: str
    storage_path: str


class ContentPurger:
    def __init__(self, documents: DocumentRepo, services: ServiceContainer) -> None:
        self.documents = documents
        self.services = services

    def purge(self, reference: ContentRef) -> None:
        if self.documents.content_exists(reference.sha256):
            return
        self.services.vector_store.delete_by_sha256(reference.sha256)
        self.services.storage.delete(reference.storage_path)
