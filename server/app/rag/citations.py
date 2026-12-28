from __future__ import annotations

import re
import unicodedata
from typing import Any

from app.api.schemas import Citation
from app.domain.enums import CitationCheck
from app.rag.passages import IMAGE_MARKER, Passage

UNKNOWN_SOURCE = "Unknown source"
DASHES = str.maketrans(dict.fromkeys("‐‑‒–—−", "-"))
LINE_BREAK_HYPHEN = re.compile(r"(?<=\w)-\s*\n\s*(?=\w)")
TOKEN = re.compile(r"-?\d+(?:[.,:]\d+)*|[^\W\d_]+|[%$€£¥]")
ELLIPSIS = re.compile(r"\[?(?:…|\.{3,})\]?")


class CitationVerifier:
    def __init__(self, passages: list[Passage]) -> None:
        self.passages = passages
        self._page_texts = [
            self._variants(item["text"].split(IMAGE_MARKER)[0]) for item in passages
        ]
        self._image_texts = [
            self._variants(" ".join(item["text"].split(IMAGE_MARKER)[1:])) for item in passages
        ]

    def verify(self, raw_citations: object) -> list[Citation]:
        items = raw_citations if isinstance(raw_citations, list) else []
        citations = [self._check(item) for item in items if isinstance(item, dict)]
        unique = {(citation.chunk_id, citation.quote): citation for citation in citations}
        return list(unique.values())

    def _check(self, item: dict[str, Any]) -> Citation:
        quote = str(item.get("quote") or "").strip()
        claimed = self._claimed_index(item.get("passage"))
        order = [claimed] if claimed is not None else []
        order += [index for index in range(len(self.passages)) if index != claimed]

        for texts, check in (
            (self._page_texts, CitationCheck.VERIFIED),
            (self._image_texts, CitationCheck.IMAGE),
        ):
            for index in order:
                if self._contains(texts[index], quote):
                    return self._cite(self.passages[index], quote, check)

        passage = self.passages[claimed] if claimed is not None else None
        return self._cite(passage, quote, CitationCheck.UNVERIFIED)

    def _claimed_index(self, number: object) -> int | None:
        if isinstance(number, str) and number.isdigit():
            number = int(number)
        if isinstance(number, int) and 1 <= number <= len(self.passages):
            return number - 1
        return None

    @staticmethod
    def _cite(passage: Passage | None, quote: str, check: CitationCheck) -> Citation:
        return Citation(
            chunk_id=passage["chunk_id"] if passage else "",
            source=passage["source"] if passage else UNKNOWN_SOURCE,
            page_number=passage["page_number"] if passage else None,
            quote=quote,
            verification=check,
        )

    @classmethod
    def _contains(cls, variants: tuple[str, ...], quote: str) -> bool:
        fragments = [cls._normalize(fragment) for fragment in ELLIPSIS.split(quote)]
        fragments = [fragment for fragment in fragments if fragment.strip()]
        return bool(fragments) and any(cls._in_order(text, fragments) for text in variants)

    @staticmethod
    def _in_order(text: str, fragments: list[str]) -> bool:
        position = 0
        for fragment in fragments:
            found = text.find(fragment, position)
            if found < 0:
                return False
            position = found + len(fragment) - 1
        return True

    @classmethod
    def _variants(cls, text: str) -> tuple[str, ...]:
        folded = text.translate(DASHES)
        return cls._normalize(folded), cls._normalize(LINE_BREAK_HYPHEN.sub("", folded))

    @staticmethod
    def _normalize(text: str) -> str:
        folded = unicodedata.normalize("NFKC", text).translate(DASHES).casefold()
        return f" {' '.join(TOKEN.findall(folded))} "
