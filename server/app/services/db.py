from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy.engine import Engine
from sqlmodel import Session, create_engine

from app.settings import settings


def build_engine() -> Engine:
    if not settings.database_url:
        raise RuntimeError("DATABASE_URL is missing in .env")
    return create_engine(settings.database_url, pool_pre_ping=True)


engine: Engine = build_engine()


def open_session() -> Session:
    return Session(engine, expire_on_commit=False)


def get_session() -> Iterator[Session]:
    with open_session() as session:
        yield session
