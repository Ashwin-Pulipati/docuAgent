from __future__ import annotations

import os
import tempfile
from collections.abc import Iterator

workdir = tempfile.mkdtemp(prefix="docuagent-tests-")
os.environ.update(
    ENV="test",
    DATABASE_URL="sqlite://",
    UPLOADS_DIR=workdir,
    OPENAI_API_KEY="test",
    ENABLE_MALWARE_SCANNING="false",
    MAX_UPLOAD_MB="1",
    MAX_FOLDER_DOCUMENTS="3",
)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.engine import Engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.api.dependencies import get_container
from app.main import app
from app.services import db
from app.services.container import ServiceContainer
from app.settings import settings
from app.workflows.inngest_app import inngest_client


class FakeVectorStore:
    def __init__(self) -> None:
        self.deleted: list[str] = []

    def delete_by_sha256(self, sha256: str) -> None:
        self.deleted.append(sha256)


class FakeEventBus:
    def __init__(self) -> None:
        self.events: list = []
        self.failing = False

    async def send(self, events) -> list[str]:
        if self.failing:
            raise ConnectionError("Inngest is offline")
        batch = events if isinstance(events, list) else [events]
        self.events.extend(batch)
        return [f"event-{index}" for index, _ in enumerate(batch)]


@pytest.fixture
def database(monkeypatch: pytest.MonkeyPatch) -> Engine:
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    event.listen(
        engine, "connect", lambda connection, _: connection.execute("PRAGMA foreign_keys=ON")
    )
    SQLModel.metadata.create_all(engine)
    monkeypatch.setattr(db, "engine", engine)
    return engine


@pytest.fixture
def session(database: Engine) -> Iterator[Session]:
    with db.open_session() as session:
        yield session


@pytest.fixture
def services() -> ServiceContainer:
    container = ServiceContainer(settings)
    container.__dict__["vector_store"] = FakeVectorStore()
    return container


@pytest.fixture
def bus(monkeypatch: pytest.MonkeyPatch) -> FakeEventBus:
    fake = FakeEventBus()
    monkeypatch.setattr(inngest_client, "send", fake.send)
    return fake


@pytest.fixture
def client(database: Engine, services: ServiceContainer, bus: FakeEventBus) -> Iterator[TestClient]:
    app.dependency_overrides[get_container] = lambda: services
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
