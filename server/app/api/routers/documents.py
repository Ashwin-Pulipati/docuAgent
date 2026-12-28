from __future__ import annotations

import logging
from typing import Annotated

from fastapi import APIRouter, File, Form, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.api.dependencies import ContainerDep, DocumentServiceDep
from app.api.schemas import Acknowledgement, DocumentResponse, DocumentUpdate
from app.domain.enums import DocumentStatus
from app.domain.errors import InvalidRequestError, JobError, PayloadTooLargeError
from app.services.document_service import DocumentService, PdfUpload
from app.services.models import Document
from app.settings import settings
from app.workflows.events import send_ingest_events
from app.workflows.purge_content import request_purge

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/documents", tags=["documents"])


async def read_upload(file: UploadFile) -> PdfUpload:
    if not file.filename:
        raise InvalidRequestError("Filename is missing")
    if file.size is not None and file.size > settings.max_upload_bytes:
        raise PayloadTooLargeError(
            f"{file.filename} is too large. The limit is {settings.max_upload_mb} MB."
        )
    return PdfUpload(filename=file.filename, content=await file.read())


async def queue_processing(service: DocumentService, documents: list[Document]) -> None:
    pending = [item for item in documents if item.status == DocumentStatus.UPLOADED.value]
    try:
        await send_ingest_events(pending)
    except Exception as error:
        logger.exception("Failed to queue %d documents", len(pending))
        await run_in_threadpool(service.mark_failed, pending)
        raise JobError("Files were saved but processing could not be started.") from error


@router.get("", response_model=list[DocumentResponse])
def list_documents(service: DocumentServiceDep):
    return service.list_all()


@router.post("", response_model=list[DocumentResponse])
async def upload_documents(
    service: DocumentServiceDep,
    files: Annotated[list[UploadFile], File()],
    folder_id: Annotated[int | None, Form()] = None,
    folder_name: Annotated[str | None, Form(max_length=100)] = None,
):
    uploads = [await read_upload(file) for file in files]
    documents = await run_in_threadpool(service.upload, uploads, folder_id, folder_name)
    await queue_processing(service, documents)
    return documents


@router.post("/{doc_id}/retry", response_model=DocumentResponse)
async def retry_document(doc_id: str, service: DocumentServiceDep):
    document = await run_in_threadpool(service.retry, doc_id)
    await queue_processing(service, [document])
    return document


@router.patch("/{doc_id}", response_model=DocumentResponse)
def update_document(doc_id: str, request: DocumentUpdate, service: DocumentServiceDep):
    if not request.model_fields_set:
        raise InvalidRequestError("No changes were provided")
    document = None
    if request.name is not None:
        document = service.rename(doc_id, request.name)
    if "folder_id" in request.model_fields_set:
        document = service.move(doc_id, request.folder_id)
    return document


@router.delete("/{doc_id}")
async def delete_document(
    doc_id: str, service: DocumentServiceDep, services: ContainerDep
) -> Acknowledgement:
    references = await run_in_threadpool(service.delete, doc_id)
    await request_purge(services, references)
    return Acknowledgement()
