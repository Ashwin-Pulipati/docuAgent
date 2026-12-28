from alembic.config import Config
from sqlalchemy import text

from alembic import command
from app.services.container import ServiceContainer, container
from app.services.db import engine
from app.services.models import SQLModel
from app.settings import settings


def reset_postgres() -> None:
    SQLModel.metadata.drop_all(engine)
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS alembic_version"))
    command.upgrade(Config("alembic.ini"), "head")


def reset_qdrant() -> None:
    container.vector_store.client.delete_collection(settings.qdrant_collection)
    ServiceContainer(settings).vector_store.client.close()


if __name__ == "__main__":
    reset_postgres()
    reset_qdrant()
