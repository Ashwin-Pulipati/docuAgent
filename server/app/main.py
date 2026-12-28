from __future__ import annotations

import inngest.fast_api
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routers import api_router
from app.domain.errors import AppError
from app.logging_config import setup_logging
from app.settings import settings
from app.workflows.agent_query import agent_query
from app.workflows.inngest_app import inngest_client
from app.workflows.inngest_pdf import inngest_pdf
from app.workflows.purge_content import purge_content


async def handle_app_error(_: Request, error: Exception) -> JSONResponse:
    status_code = error.status_code if isinstance(error, AppError) else 500
    return JSONResponse(status_code=status_code, content={"detail": str(error)})


def create_app() -> FastAPI:
    setup_logging(settings.log_level)

    app = FastAPI(title=settings.app_name)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_exception_handler(AppError, handle_app_error)
    app.include_router(api_router)
    inngest.fast_api.serve(app, inngest_client, [inngest_pdf, agent_query, purge_content])
    return app


app = create_app()
