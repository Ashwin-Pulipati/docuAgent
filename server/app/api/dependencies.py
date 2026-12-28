from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Response
from sqlmodel import Session

from app.services.chat_service import ChatService
from app.services.container import ServiceContainer, container
from app.services.db import get_session
from app.services.document_service import DocumentService
from app.services.folder_service import FolderService


def get_container() -> ServiceContainer:
    return container


SessionDep = Annotated[Session, Depends(get_session)]
ContainerDep = Annotated[ServiceContainer, Depends(get_container)]


def get_folder_service(session: SessionDep) -> FolderService:
    return FolderService(session)


def get_document_service(session: SessionDep, services: ContainerDep) -> DocumentService:
    return DocumentService(session, services)


def get_chat_service(session: SessionDep) -> ChatService:
    return ChatService(session)


def disable_cache(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


FolderServiceDep = Annotated[FolderService, Depends(get_folder_service)]
DocumentServiceDep = Annotated[DocumentService, Depends(get_document_service)]
ChatServiceDep = Annotated[ChatService, Depends(get_chat_service)]
