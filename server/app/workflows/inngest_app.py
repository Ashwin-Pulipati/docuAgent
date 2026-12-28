from __future__ import annotations

import logging

import inngest

from app.settings import settings

inngest_client = inngest.Inngest(
    app_id=settings.inngest_app_id,
    logger=logging.getLogger("uvicorn"),
    is_production=settings.env == "prod",
    serializer=inngest.PydanticSerializer(),
)
