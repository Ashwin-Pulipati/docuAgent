from __future__ import annotations

from dataclasses import dataclass
from itertools import batched
from typing import Any

from app.rag.passages import Passage

SECTION_CHARS = 40_000
MAX_SECTIONS = 24
PARALLEL_SECTIONS = 4


@dataclass(frozen=True)
class Section:
    offset: int
    passages: list[Passage]


class SummaryPlan:
    def __init__(self, passages: list[Passage]) -> None:
        self.total = len(passages)
        self.passages = self._sample(passages)
        self.sections = self._split(self.passages)

    @property
    def is_complete(self) -> bool:
        return len(self.passages) == self.total

    @property
    def waves(self) -> list[tuple[Section, ...]]:
        return list(batched(self.sections, PARALLEL_SECTIONS))

    @property
    def coverage_note(self) -> str:
        if self.is_complete:
            return ""
        return (
            f"\n\n*This covers {len(self.passages)} of {self.total} passages, "
            "sampled evenly across the material.*"
        )

    @staticmethod
    def notes_from(section: Section, response: dict[str, Any] | None) -> list[str]:
        notes = (response or {}).get("notes")
        lines = []
        for note in notes if isinstance(notes, list) else []:
            if not isinstance(note, dict) or not isinstance(note.get("passage"), int):
                continue
            if not 1 <= note["passage"] <= len(section.passages):
                continue
            passage = section.passages[note["passage"] - 1]
            number = section.offset + note["passage"]
            lines.append(
                f"[{number}] {passage['source']}: {note.get('point')} "
                f'(quote: "{note.get("quote")}")'
            )
        return lines

    @staticmethod
    def _sample(passages: list[Passage]) -> list[Passage]:
        size = sum(len(passage["text"]) for passage in passages)
        budget = SECTION_CHARS * MAX_SECTIONS
        if size <= budget:
            return passages
        count = max(1, len(passages) * budget // size)
        return [passages[index * len(passages) // count] for index in range(count)]

    @staticmethod
    def _split(passages: list[Passage]) -> list[Section]:
        sections: list[Section] = []
        current: list[Passage] = []
        size = 0
        for position, passage in enumerate(passages):
            if current and size + len(passage["text"]) > SECTION_CHARS:
                sections.append(Section(position - len(current), current))
                current, size = [], 0
            current.append(passage)
            size += len(passage["text"])
        if current:
            sections.append(Section(len(passages) - len(current), current))
        return sections
