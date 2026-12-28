from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from sqlmodel import Session

from app.domain.enums import DocumentStatus
from app.domain.errors import InvalidRequestError, NotFoundError, PayloadTooLargeError
from app.services.container import ServiceContainer
from app.services.content_purger import ContentRef
from app.services.models import Document
from app.services.repositories import DocumentRepo, FolderRepo

PDF_SIGNATURE = b"%PDF-"
PDF_SIGNATURE_WINDOW = 1024


@dataclass(frozen=True)
class PdfUpload:
    filename: str
    content: bytes


class DocumentService:
    def __init__(self, session: Session, services: ServiceContainer) -> None:
        self.documents = DocumentRepo(session)
        self.folders = FolderRepo(session)
        self.services = services
        self.limits = services.config

    def list_all(self) -> Sequence[Document]:
        return self.documents.list_all()

    def upload(
        self, uploads: list[PdfUpload], folder_id: int | None, folder_name: str | None
    ) -> list[Document]:
        for upload in uploads:
            self._validate_pdf(upload)

        existing = self.folders.get_by_name(folder_name) if folder_name else None
        target_id = folder_id or (existing.id if existing else None)
        incoming_bytes = sum(len(upload.content) for upload in uploads)
        if target_id is not None or folder_name:
            self._ensure_capacity(target_id, len(uploads), incoming_bytes)

        for upload in uploads:
            self.services.scanner.scan(upload.filename, upload.content)

        if target_id is None and folder_name:
            target_id = self.folders.create(folder_name).id

        stored = [
            self.services.storage.save_pdf(upload.filename, upload.content) for upload in uploads
        ]
        return self.documents.create_all(stored, target_id)

    def mark_failed(self, documents: list[Document]) -> None:
        for document in documents:
            self.documents.set_status(document.doc_id, DocumentStatus.FAILED)

    def retry(self, doc_id: str) -> Document:
        document = self._require(doc_id)
        if document.status != DocumentStatus.FAILED.value:
            raise InvalidRequestError("Only documents that failed can be retried.")
        if not self.services.storage.exists(document.storage_path):
            raise InvalidRequestError("The original file is no longer stored. Upload it again.")
        return self.documents.requeue(document)

    def rename(self, doc_id: str, name: str) -> Document:
        if not name.lower().endswith(".pdf") or not name[:-4].strip():
            raise InvalidRequestError("Invalid filename (must end in .pdf)")
        return self.documents.rename(self._require(doc_id), name)

    def move(self, doc_id: str, folder_id: int | None) -> Document:
        document = self._require(doc_id)
        if document.folder_id == folder_id:
            return document
        if folder_id is not None:
            self._ensure_capacity(folder_id, 1, document.size_bytes)
        return self.documents.move(document, folder_id)

    def delete(self, doc_id: str) -> list[ContentRef]:
        document = self.documents.get_by_doc_id(doc_id)
        if document is None:
            return []
        reference = ContentRef(document.sha256, document.storage_path)
        self.documents.delete(document)
        return [reference]

    def _require(self, doc_id: str) -> Document:
        document = self.documents.get_by_doc_id(doc_id)
        if document is None:
            raise NotFoundError("Document not found")
        return document

    def _validate_pdf(self, upload: PdfUpload) -> None:
        if len(upload.content) > self.limits.max_upload_bytes:
            raise PayloadTooLargeError(
                f"{upload.filename} is too large. The limit is {self.limits.max_upload_mb} MB."
            )
        if PDF_SIGNATURE not in upload.content[:PDF_SIGNATURE_WINDOW]:
            raise InvalidRequestError(f"{upload.filename} is not a valid PDF.")

    def _ensure_capacity(self, folder_id: int | None, count: int, size_bytes: int) -> None:
        documents: Sequence[Document] = []
        if folder_id is not None:
            if self.folders.get(folder_id) is None:
                raise NotFoundError("Folder not found")
            documents = self.documents.list_by_folder(folder_id)
        if len(documents) + count > self.limits.max_folder_documents:
            raise InvalidRequestError(
                f"Folder limit reached (max {self.limits.max_folder_documents} files)."
            )
        if sum(item.size_bytes for item in documents) + size_bytes > self.limits.max_folder_bytes:
            raise InvalidRequestError(
                f"Folder size limit reached (max {self.limits.max_folder_mb} MB)."
            )
