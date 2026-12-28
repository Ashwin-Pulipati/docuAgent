from __future__ import annotations

from app.rag.keywords import Bm25, compounds, search_terms
from app.rag.passages import Passage

FUSION_OFFSET = 60
EXCERPT_LENGTH = 900
EXCERPT_LEAD = 250


def fuse(question: str, passages: list[Passage]) -> list[Passage]:
    pool = list({passage["text"]: passage for passage in passages}.values())
    codes = {term for term in compounds(question) if any(map(str.isdigit, term))}
    keyword_scores = Bm25([passage["text"] for passage in pool]).scores(question)
    by_meaning = sorted(range(len(pool)), key=lambda index: -pool[index]["score"])
    by_keyword = sorted(
        (index for index, score in enumerate(keyword_scores) if score > 0),
        key=lambda index: -keyword_scores[index],
    )
    by_code = [index for index in by_keyword if codes & compounds(pool[index]["text"])]
    fused = dict.fromkeys(range(len(pool)), 0.0)
    for ranking in (by_meaning, by_keyword, by_code):
        for rank, index in enumerate(ranking, start=1):
            fused[index] += 1 / (FUSION_OFFSET + rank)
    return [pool[index] for index in sorted(fused, key=lambda index: -fused[index])]


def reorder(passages: list[Passage], ranking: object) -> list[Passage]:
    numbers = ranking if isinstance(ranking, list) else []
    preferred = [
        number - 1
        for number in dict.fromkeys(item for item in numbers if type(item) is int)
        if 1 <= number <= len(passages)
    ]
    remaining = [index for index in range(len(passages)) if index not in preferred]
    return [passages[index] for index in (*preferred, *remaining)]


def excerpt(question: str, passage: Passage) -> str:
    text = passage["text"]
    lowered = text.lower()
    positions = (lowered.find(term.lower()) for term in search_terms(question))
    match = next((position for position in positions if position >= 0), 0)
    start = max(0, min(match - EXCERPT_LEAD, len(text) - EXCERPT_LENGTH))
    return " ".join(text[start : start + EXCERPT_LENGTH].split())
