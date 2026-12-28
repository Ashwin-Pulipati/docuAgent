from __future__ import annotations

from typing import TypedDict

IMAGE_MARKER = "--- [Image Description] ---"


class Passage(TypedDict):
    chunk_id: str
    doc_id: str
    source: str
    text: str
    page_number: int | None
    chunk_index: int
    score: float


class Turn(TypedDict):
    role: str
    content: str


def numbered(passages: list[Passage]) -> str:
    return "\n\n".join(
        f"[{number}] {passage['source']}, page {passage['page_number'] or 'unknown'}\n"
        f"{passage['text']}"
        for number, passage in enumerate(passages, start=1)
    )
