from __future__ import annotations

from fastapi import APIRouter
from fastapi.concurrency import run_in_threadpool

from app.api.dependencies import ContainerDep, FolderServiceDep
from app.api.schemas import Acknowledgement, FolderInput, FolderResponse
from app.workflows.purge_content import request_purge

router = APIRouter(prefix="/folders", tags=["folders"])


@router.get("", response_model=list[FolderResponse])
def list_folders(service: FolderServiceDep):
    return service.list_all()


@router.post("", response_model=FolderResponse)
def create_folder(request: FolderInput, service: FolderServiceDep):
    return service.create(request.name)


@router.patch("/{folder_id}", response_model=FolderResponse)
def rename_folder(folder_id: int, request: FolderInput, service: FolderServiceDep):
    return service.rename(folder_id, request.name)


@router.delete("/{folder_id}")
async def delete_folder(
    folder_id: int, service: FolderServiceDep, services: ContainerDep
) -> Acknowledgement:
    references = await run_in_threadpool(service.delete, folder_id)
    await request_purge(services, references)
    return Acknowledgement()
