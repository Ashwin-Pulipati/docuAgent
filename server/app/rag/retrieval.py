from __future__ import annotations

import logging
from collections.abc import Callable

from app.domain.scope import RetrievalScope
from app.rag.keywords import search_terms
from app.rag.passages import Passage
from app.rag.ranking import fuse
from app.services.container import ServiceContainer
from app.services.db import open_session
from app.services.repositories import DocumentRepo

logger = logging.getLogger(__name__)

SEMANTIC_LIMIT = 24
MATCHES_PER_TERM = 6
CANDIDATE_LIMIT = 24


type ContentFinder = Callable[[RetrievalScope], list[str]]


def stored_content(scope: RetrievalScope) -> list[str]:
    with open_session() as session:
        return DocumentRepo(session).content_hashes(scope)


class RetrievalService:
    def __init__(
        self, services: ServiceContainer, find_content: ContentFinder = stored_content
    ) -> None:
        self.services = services
        self.find_content = find_content

    def candidates(self, scope: RetrievalScope, question: str) -> list[Passage]:
        sha256s = self.find_content(scope)
        if not sha256s:
            return []
        [vector] = self.services.embedder.embed([question])
        store = self.services.vector_store
        found = [
            *store.search(vector, SEMANTIC_LIMIT, sha256s),
            *store.search_terms(vector, search_terms(question), MATCHES_PER_TERM, sha256s),
        ]
        ranked = fuse(question, found)[:CANDIDATE_LIMIT]
        logger.info("Kept %d of %d passages for %s", len(ranked), len(found), scope)
        return ranked

    def everything(self, scope: RetrievalScope) -> list[Passage]:
        sha256s = self.find_content(scope)
        if not sha256s:
            return []
        return self.services.vector_store.read_all(sha256s)
