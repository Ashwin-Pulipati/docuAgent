import asyncio

import pytest

from app.domain.enums import CitationCheck
from app.domain.scope import RetrievalScope
from app.rag import summaries
from app.rag.passages import Passage, Turn
from app.rag.pipeline import INCOMPLETE_MESSAGE, NO_CONTENT_MESSAGE, Query, RagPipeline
from app.rag.summaries import SummaryPlan
from tests.rag_support import ScriptedSteps, passage


class StubRetrieval:
    def __init__(self, passages: list[Passage]) -> None:
        self.passages = passages
        self.questions: list[str] = []

    def candidates(self, _scope: RetrievalScope, question: str) -> list[Passage]:
        self.questions.append(question)
        return self.passages

    def everything(self, _scope: RetrievalScope) -> list[Passage]:
        return self.passages


def run(steps: ScriptedSteps, passages: list[Passage], history: list[Turn] | None = None):
    retrieval = StubRetrieval(passages)
    query = Query("What about the second one?", RetrievalScope(doc_id="a"), 2, history or [])
    result = asyncio.run(RagPipeline(retrieval).run(query, steps))  # type: ignore[arg-type]
    return result, retrieval


def plan(intent: str, question: str = "What does plan B cost?") -> dict:
    return {"intent": intent, "standalone_question": question, "clarifying_question": "Which one?"}


def test_follow_up_uses_the_rewritten_question():
    steps = ScriptedSteps(
        {
            "plan": plan("qa"),
            "generate": {
                "answer": "It costs $20.",
                "citations": [{"passage": 1, "quote": "Plan B costs $20"}],
            },
        }
    )
    history: list[Turn] = [{"role": "user", "content": "Compare plan A and plan B"}]
    result, retrieval = run(steps, [passage("Plan B costs $20 monthly.")], history)
    assert "Compare plan A and plan B" in steps.prompt("plan")
    assert retrieval.questions == ["What does plan B cost?"]
    assert result.answer == "It costs $20."
    assert result.citations[0].verification == CitationCheck.VERIFIED


def test_reranking_decides_which_passages_are_used():
    steps = ScriptedSteps(
        {"plan": plan("qa"), "rerank": {"ranking": [4, 3]}, "generate": {"answer": "ok"}}
    )
    run(steps, [passage(f"passage-{number}", number) for number in range(4)])
    prompt = steps.prompt("generate-grounded")
    assert "passage-3" in prompt and "passage-2" in prompt
    assert "passage-0" not in prompt


def test_unclear_questions_ask_for_detail():
    result, _ = run(ScriptedSteps({"plan": plan("clarify")}), [passage("x")])
    assert result.needs_clarification
    assert result.clarifying_question == "Which one?"


@pytest.mark.parametrize("intent", ["qa", "summarize"])
def test_empty_sources_are_explained(intent):
    result, _ = run(ScriptedSteps({"plan": plan(intent)}), [])
    assert result.clarifying_question == NO_CONTENT_MESSAGE


def test_truncated_answers_never_show_raw_json():
    steps = ScriptedSteps({"plan": plan("qa"), "generate": '{"answer": "It star'})
    result, _ = run(steps, [passage("x")])
    assert result.clarifying_question == INCOMPLETE_MESSAGE


def test_unusable_plan_falls_back_to_the_original_question():
    steps = ScriptedSteps({"plan": "nonsense", "generate": {"answer": "ok"}})
    result, retrieval = run(steps, [passage("x")])
    assert retrieval.questions == ["What about the second one?"]
    assert result.intent == "qa"


def test_long_documents_are_read_in_full(monkeypatch):
    monkeypatch.setattr(summaries, "SECTION_CHARS", 60)
    passages = [passage(f"Fact number {number} is important.", number) for number in range(12)]
    steps = ScriptedSteps(
        {
            "plan": plan("summarize"),
            "read-section": {"notes": [{"point": "A fact", "passage": 2, "quote": "important"}]},
            "generate-summary": {
                "answer": "Everything matters.",
                "citations": [{"passage": 12, "quote": "Fact number 11 is important"}],
            },
        }
    )
    result, _ = run(steps, passages)
    read = "".join(item.prompt for item in steps.inferences if "read-section" in item.step_id)
    assert all(f"Fact number {number} " in read for number in range(12))
    assert "[12] a.pdf: A fact" in steps.prompt("generate-summary")
    assert result.citations[0].chunk_id == "a.pdf-11"
    assert result.answer == "Everything matters."


def test_oversized_libraries_are_sampled_and_disclosed(monkeypatch):
    monkeypatch.setattr(summaries, "SECTION_CHARS", 10)
    monkeypatch.setattr(summaries, "MAX_SECTIONS", 5)
    summary = SummaryPlan([passage("0123456789", number) for number in range(50)])
    assert [item["chunk_index"] for item in summary.passages] == [0, 10, 20, 30, 40]
    assert "5 of 50 passages" in summary.coverage_note
