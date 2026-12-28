from fastapi import APIRouter, Depends

from app.api.dependencies import disable_cache
from app.api.routers import chats, documents, folders, queries, system

api_router = APIRouter(dependencies=[Depends(disable_cache)])
for module in (system, folders, documents, chats, queries):
    api_router.include_router(module.router)

__all__ = ["api_router"]
