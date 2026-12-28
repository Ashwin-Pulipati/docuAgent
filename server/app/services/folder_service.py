from __future__ import annotations

from collections.abc import Sequence

from sqlmodel import Session

from app.domain.errors import NotFoundError
from app.services.content_purger import ContentRef
from app.services.models import Folder
from app.services.repositories import DocumentRepo, FolderRepo


class FolderService:
    def __init__(self, session: Session) -> None:
        self.folders = FolderRepo(session)
        self.documents = DocumentRepo(session)

    def list_all(self) -> Sequence[Folder]:
        return self.folders.list_all()

    def create(self, name: str) -> Folder:
        return self.folders.create(name)

    def rename(self, folder_id: int, name: str) -> Folder:
        folder = self.folders.get(folder_id)
        if folder is None:
            raise NotFoundError("Folder not found")
        return self.folders.rename(folder, name)

    def delete(self, folder_id: int) -> list[ContentRef]:
        references = [
            ContentRef(document.sha256, document.storage_path)
            for document in self.documents.list_by_folder(folder_id)
        ]
        self.folders.delete(folder_id)
        return list(set(references))
