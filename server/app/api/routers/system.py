from __future__ import annotations

from fastapi import APIRouter

from app.api.schemas import CapabilitiesResponse, HealthResponse
from app.settings import settings

router = APIRouter(tags=["system"])


@router.get("/health")
def health() -> HealthResponse:
    return HealthResponse(service=settings.app_name, env=settings.env)


@router.get("/capabilities")
def capabilities() -> CapabilitiesResponse:
    return CapabilitiesResponse(
        malware_scanning=settings.enable_malware_scanning,
        max_upload_mb=settings.max_upload_mb,
        max_folder_documents=settings.max_folder_documents,
    )
