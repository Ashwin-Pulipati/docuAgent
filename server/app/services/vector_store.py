from __future__ import annotations

from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from http import HTTPStatus

from qdrant_client import QdrantClient
from qdrant_client.http.exceptions import UnexpectedResponse
from qdrant_client.models import (
    Condition,
    Distance,
    FieldCondition,
    Filter,
    MatchAny,
    MatchText,
    MatchValue,
    PayloadSchemaType,
    PointStruct,
    QueryRequest,
    Record,
    ScoredPoint,
    TextIndexParams,
    TextIndexType,
    TokenizerType,
    VectorParams,
)

from app.domain.errors import VectorStoreError
from app.rag.passages import Passage

TEXT_FIELD = "text"
READ_PAGE_SIZE = 256
PAYLOAD_INDEXES = {
    "doc_id": PayloadSchemaType.KEYWORD,
    "sha256": PayloadSchemaType.KEYWORD,
    TEXT_FIELD: TextIndexParams(
        type=TextIndexType.TEXT, tokenizer=TokenizerType.WORD, min_token_len=1, lowercase=True
    ),
}


class QdrantVectorStore:
    def __init__(self, *, url: str, collection: str, dim: int, api_key: str | None) -> None:
        self.collection = collection
        try:
            self.client = QdrantClient(location=url, api_key=api_key, timeout=30)
            self._ensure_collection(dim)
            for field_name, schema in PAYLOAD_INDEXES.items():
                self.client.create_payload_index(
                    collection_name=collection,
                    field_name=field_name,
                    field_schema=schema,
                )
        except Exception as error:
            raise VectorStoreError("The vector store is unavailable.") from error

    def _ensure_collection(self, dim: int) -> None:
        if self.client.collection_exists(self.collection):
            return
        try:
            self.client.create_collection(
                collection_name=self.collection,
                vectors_config=VectorParams(size=dim, distance=Distance.COSINE),
            )
        except UnexpectedResponse as error:
            if error.status_code != HTTPStatus.CONFLICT:
                raise

    def upsert(self, points: list[PointStruct]) -> None:
        try:
            self.client.upsert(self.collection, points=points)
        except Exception as error:
            raise VectorStoreError("Failed to index document content.") from error

    def delete_by_sha256(self, sha256: str) -> None:
        try:
            self.client.delete(
                collection_name=self.collection,
                points_selector=Filter(
                    must=[FieldCondition(key="sha256", match=MatchValue(value=sha256))]
                ),
            )
        except Exception as error:
            raise VectorStoreError("Failed to remove document content.") from error

    def search(self, vector: list[float], limit: int, sha256s: list[str]) -> list[Passage]:
        with self._reading():
            points = self.client.query_points(
                collection_name=self.collection,
                query=vector,
                query_filter=self._filter(sha256s),
                with_payload=True,
                limit=limit,
            ).points
        return self._to_passages(points)

    def search_terms(
        self,
        vector: list[float],
        terms: list[str],
        limit_per_term: int,
        sha256s: list[str],
    ) -> list[Passage]:
        if not terms:
            return []
        with self._reading():
            responses = self.client.query_batch_points(
                collection_name=self.collection,
                requests=[
                    QueryRequest(
                        query=vector,
                        filter=self._filter(sha256s, term),
                        with_payload=True,
                        limit=limit_per_term,
                    )
                    for term in terms
                ],
            )
        return self._to_passages([point for response in responses for point in response.points])

    def read_all(self, sha256s: list[str]) -> list[Passage]:
        records: list[Record] = []
        offset = None
        with self._reading():
            while True:
                page, offset = self.client.scroll(
                    collection_name=self.collection,
                    scroll_filter=self._filter(sha256s),
                    limit=READ_PAGE_SIZE,
                    offset=offset,
                    with_payload=True,
                )
                records.extend(page)
                if offset is None:
                    break
        passages = self._to_passages(records)
        return sorted(
            passages, key=lambda item: (item["source"], item["doc_id"], item["chunk_index"])
        )

    @contextmanager
    def _reading(self) -> Iterator[None]:
        try:
            yield
        except Exception as error:
            raise VectorStoreError("Document search failed.") from error

    @staticmethod
    def _filter(sha256s: list[str], term: str | None = None) -> Filter:
        conditions: list[Condition] = [FieldCondition(key="sha256", match=MatchAny(any=sha256s))]
        if term:
            conditions.append(FieldCondition(key=TEXT_FIELD, match=MatchText(text=term)))
        return Filter(must=conditions)

    @staticmethod
    def _to_passages(points: Sequence[ScoredPoint | Record]) -> list[Passage]:
        return [
            Passage(
                chunk_id=str(point.id),
                doc_id=payload.get("doc_id") or "",
                source=payload.get("source") or "",
                text=payload[TEXT_FIELD],
                page_number=payload.get("page_number"),
                chunk_index=payload.get("chunk_index") or 0,
                score=point.score if isinstance(point, ScoredPoint) else 0.0,
            )
            for point in points
            if (payload := point.payload or {}).get(TEXT_FIELD)
        ]
