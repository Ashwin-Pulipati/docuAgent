from __future__ import annotations

import asyncio
import sys
import warnings

from app.domain.enums import CitationCheck
from app.settings import settings
from evals.dataset import CASES
from evals.suite import Outcome, QualitySuite

MIN_CORRECT = 0.85
MIN_VERIFIED = 0.9


def ratio(values: list[bool]) -> float:
    return sum(values) / len(values) if values else 1.0


def describe(outcome: Outcome) -> str:
    status = "PASS" if outcome.is_correct else "FAIL"
    detail = "" if outcome.is_correct else f"\n       {outcome.result.model_dump_json()[:400]}"
    return f"{status}  {outcome.case.name}{detail}"


def report(outcomes: list[Outcome]) -> bool:
    located = [item for item in outcomes if item.case.page and not item.case.history]
    citations = [citation for item in outcomes for citation in item.result.citations]
    correct = ratio([item.is_correct for item in outcomes])
    verified = ratio([item.verification == CitationCheck.VERIFIED for item in citations])

    print("\n".join(describe(item) for item in outcomes))
    print(
        f"\nRight page found, meaning only    {ratio([item.semantic_hit for item in located]):.0%}"
    )
    print(f"Right page found, hybrid search   {ratio([item.hybrid_hit for item in located]):.0%}")
    paged = [item.cites_expected_page for item in outcomes if item.case.page]
    print(f"Cites the right page              {ratio(paged):.0%}")
    print(f"Quotes verified                   {verified:.0%} of {len(citations)}")
    print(f"Answers correct                   {correct:.0%} of {len(outcomes)}")
    return correct >= MIN_CORRECT and verified >= MIN_VERIFIED


def main() -> int:
    warnings.filterwarnings("ignore", message="Payload indexes have no effect")
    suite = QualitySuite(settings)
    suite.index_documents()
    return 0 if report(asyncio.run(suite.run(CASES))) else 1


if __name__ == "__main__":
    sys.exit(main())
