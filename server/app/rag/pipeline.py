from __future__ import annotations

import json
from dataclasses import dataclass, field
from functools import partial
from typing import Any

from app.api.schemas import AgenticResult
from app.domain.scope import RetrievalScope
from app.rag.citations import CitationVerifier
from app.rag.passages import Passage, Turn
from app.rag.prompts import (
    INTENT_INSTRUCTIONS,
    answer_prompt,
    combine_prompt,
    plan_prompt,
    rerank_prompt,
    section_prompt,
)
from app.rag.ranking import reorder
from app.rag.retrieval import RetrievalService
from app.rag.steps import Inference, StepRunner
from app.rag.summaries import SummaryPlan

NO_CONTENT_MESSAGE = (
    "I couldn't find relevant content in the selected documents. "
    "Try rephrasing your question or choosing a different source."
)
AMBIGUOUS_MESSAGE = "Could you share a little more detail about what you're looking for?"
INCOMPLETE_MESSAGE = (
    "I couldn't finish that answer. Please try again, or ask about a smaller part of the document."
)


@dataclass(frozen=True)
class Query:
    question: str
    scope: RetrievalScope
    top_k: int
    history: list[Turn] = field(default_factory=list)


class RagPipeline:
    def __init__(self, retrieval: RetrievalService) -> None:
        self.retrieval = retrieval

    async def run(self, query: Query, steps: StepRunner) -> AgenticResult:
        plan = parse_json(
            await steps.infer(
                Inference(
                    "plan",
                    plan_prompt(query.question, query.history, query.scope.description),
                    max_tokens=400,
                )
            )
        )
        intent = (plan or {}).get("intent")
        question = str((plan or {}).get("standalone_question") or "").strip() or query.question
        if intent == "clarify":
            message = (plan or {}).get("clarifying_question") or AMBIGUOUS_MESSAGE
            return clarification(str(message))
        if intent == "summarize":
            return await self._summarize(query, question, steps)
        return await self._answer(
            query, question, intent if intent in INTENT_INSTRUCTIONS else "qa", steps
        )

    async def _answer(
        self, query: Query, question: str, intent: str, steps: StepRunner
    ) -> AgenticResult:
        candidates = await steps.run(
            "retrieve", partial(self.retrieval.candidates, query.scope, question)
        )
        if not candidates:
            return clarification(NO_CONTENT_MESSAGE)
        passages = await self._rerank(question, candidates, query, steps)
        response = await steps.infer(
            Inference(
                "generate-grounded",
                answer_prompt(question, passages, intent, query.history),
                max_tokens=2000,
                temperature=0.2,
            )
        )
        return self._conclude(intent, response, passages)

    async def _rerank(
        self, question: str, candidates: list[Passage], query: Query, steps: StepRunner
    ) -> list[Passage]:
        limit = query.scope.context_size(query.top_k)
        if len(candidates) <= limit:
            return candidates
        response = await steps.infer(
            Inference("rerank", rerank_prompt(question, candidates), max_tokens=200)
        )
        return reorder(candidates, (parse_json(response) or {}).get("ranking"))[:limit]

    async def _summarize(self, query: Query, question: str, steps: StepRunner) -> AgenticResult:
        everything = await steps.run(
            "load-passages", partial(self.retrieval.everything, query.scope)
        )
        if not everything:
            return clarification(NO_CONTENT_MESSAGE)

        plan = SummaryPlan(everything)
        if len(plan.sections) == 1:
            prompt = answer_prompt(question, plan.passages, "summarize", query.history)
        else:
            prompt = combine_prompt(question, "\n".join(await self._read(plan, question, steps)))
        response = await steps.infer(
            Inference("generate-summary", prompt, max_tokens=3000, temperature=0.2)
        )
        result = self._conclude("summarize", response, plan.passages)
        if not result.needs_clarification:
            result.answer += plan.coverage_note
        return result

    @staticmethod
    async def _read(plan: SummaryPlan, question: str, steps: StepRunner) -> list[str]:
        notes: list[str] = []
        for wave in plan.waves:
            responses = await steps.infer_all(
                [
                    Inference(
                        f"read-section-{section.offset}",
                        section_prompt(question, section.passages),
                        max_tokens=1500,
                    )
                    for section in wave
                ]
            )
            for section, response in zip(wave, responses, strict=True):
                notes.extend(plan.notes_from(section, parse_json(response)))
        return notes

    @staticmethod
    def _conclude(intent: str, response: str, passages: list[Passage]) -> AgenticResult:
        answer = parse_json(response)
        if answer is None:
            return clarification(INCOMPLETE_MESSAGE)
        return AgenticResult.model_validate(
            {
                "intent": intent,
                "answer": str(answer.get("answer") or "").strip(),
                "citations": CitationVerifier(passages).verify(answer.get("citations")),
                "needs_clarification": bool(answer.get("needs_clarification")),
                "clarifying_question": answer.get("clarifying_question"),
                "reaction": answer.get("reaction"),
                "sources": sorted({passage["source"] for passage in passages}),
                "num_contexts": len(passages),
            }
        )


def clarification(question: str) -> AgenticResult:
    return AgenticResult(intent="clarify", needs_clarification=True, clarifying_question=question)


def parse_json(content: str) -> dict[str, Any] | None:
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError:
        return None
    return parsed if isinstance(parsed, dict) else None
