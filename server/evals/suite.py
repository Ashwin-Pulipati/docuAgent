from __future__ import annotations

import asyncio
import uuid
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from openai import AsyncOpenAI

from app.api.schemas import AgenticResult
from app.domain.enums import CitationCheck
from app.domain.scope import RetrievalScope
from app.rag.passages import Passage
from app.rag.pipeline import Query, RagPipeline
from app.rag.retrieval import RetrievalService
from app.rag.steps import Inference
from app.services.chunking import PageChunk
from app.services.container import ServiceContainer
from app.settings import Settings
from app.workflows.inngest_pdf import PdfIngestion, PdfSource
from evals.dataset import DOCUMENTS, Case

CONTEXT_SIZE = 6
IDENTITIES = {name: str(uuid.uuid5(uuid.NAMESPACE_URL, name)) for name in DOCUMENTS}
PARALLEL_CASES = 3


class DirectSteps:
    def __init__(self, client: AsyncOpenAI, model: str) -> None:
        self.client = client
        self.model = model

    async def run[ResultT](self, step_id: str, task: Callable[[], ResultT]) -> ResultT:
        return await asyncio.to_thread(task)

    async def infer(self, inference: Inference) -> str:
        response = await self.client.chat.completions.create(model=self.model, **inference.body())
        return response.choices[0].message.content or ""

    async def infer_all(self, inferences: Sequence[Inference]) -> list[str]:
        return list(await asyncio.gather(*(self.infer(item) for item in inferences)))


@dataclass(frozen=True)
class Outcome:
    case: Case
    result: AgenticResult
    semantic_hit: bool
    hybrid_hit: bool

    @property
    def is_correct(self) -> bool:
        if not self.case.is_answerable:
            return self.result.needs_clarification
        answer = self.result.answer.lower()
        return all(fact.lower() in answer for fact in self.case.facts)

    @property
    def cites_expected_page(self) -> bool:
        return any(
            citation.source == self.case.source
            and citation.page_number == self.case.page
            and citation.verification == CitationCheck.VERIFIED
            for citation in self.result.citations
        )


class QualitySuite:
    def __init__(self, config: Settings) -> None:
        self.services = ServiceContainer(config.model_copy(update={"qdrant_url": ":memory:"}))
        self.retrieval = RetrievalService(self.services, lambda _: list(IDENTITIES.values()))
        self.pipeline = RagPipeline(self.retrieval)
        self.steps = DirectSteps(AsyncOpenAI(api_key=config.openai_api_key), config.chat_model)
        self.limit = asyncio.Semaphore(PARALLEL_CASES)

    def index_documents(self) -> None:
        for name, pages in DOCUMENTS.items():
            identity = IDENTITIES[name]
            source = PdfSource(doc_id=identity, pdf_path=name, source_id=name, sha256=identity)
            chunks: list[PageChunk] = [
                {"text": text, "page_number": number} for number, text in enumerate(pages, start=1)
            ]
            PdfIngestion(source, self.services).embed_and_upsert(chunks)

    async def run(self, cases: Sequence[Case]) -> list[Outcome]:
        return list(await asyncio.gather(*(self._evaluate(case) for case in cases)))

    async def _evaluate(self, case: Case) -> Outcome:
        async with self.limit:
            scope = RetrievalScope()
            semantic, hybrid = await asyncio.to_thread(self._retrieve, case, scope)
            query = Query(case.question, scope, CONTEXT_SIZE, case.history)
            return Outcome(
                case=case,
                result=await self.pipeline.run(query, self.steps),
                semantic_hit=self._contains_page(case, semantic),
                hybrid_hit=self._contains_page(case, hybrid),
            )

    def _retrieve(self, case: Case, scope: RetrievalScope) -> tuple[list[Passage], list[Passage]]:
        [vector] = self.services.embedder.embed([case.question])
        semantic = self.services.vector_store.search(
            vector, CONTEXT_SIZE, list(IDENTITIES.values())
        )
        return semantic, self.retrieval.candidates(scope, case.question)[:CONTEXT_SIZE]

    @staticmethod
    def _contains_page(case: Case, passages: list[Passage]) -> bool:
        return any(
            item["source"] == case.source and item["page_number"] == case.page for item in passages
        )
