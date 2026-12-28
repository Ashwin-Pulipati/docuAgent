import httpx
import pytest
from qdrant_client.http.exceptions import UnexpectedResponse

from app.domain.errors import VectorStoreError
from app.services import vector_store


class RacingClient:
    def __init__(self, status_code: int) -> None:
        self.status_code = status_code
        self.indexed: list[str] = []

    def collection_exists(self, _collection: str) -> bool:
        return False

    def create_collection(self, **_options: object) -> None:
        raise UnexpectedResponse(self.status_code, "failed", b"", httpx.Headers())

    def create_payload_index(self, *, field_name: str, **_options: object) -> None:
        self.indexed.append(field_name)


def open_store(monkeypatch: pytest.MonkeyPatch, client: RacingClient) -> None:
    monkeypatch.setattr(vector_store, "QdrantClient", lambda **_options: client)
    vector_store.QdrantVectorStore(url="http://qdrant", collection="docs", dim=3, api_key=None)


def test_collection_created_by_another_worker_is_reused(monkeypatch: pytest.MonkeyPatch) -> None:
    client = RacingClient(status_code=409)
    open_store(monkeypatch, client)
    assert client.indexed == list(vector_store.PAYLOAD_INDEXES)


def test_other_collection_failures_are_reported(monkeypatch: pytest.MonkeyPatch) -> None:
    with pytest.raises(VectorStoreError):
        open_store(monkeypatch, RacingClient(status_code=500))
