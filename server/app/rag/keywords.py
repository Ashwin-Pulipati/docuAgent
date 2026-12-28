from __future__ import annotations

import math
import re
from collections import Counter

MAX_TERMS = 8
WORD = re.compile(r"\w+")
COMPOUND = re.compile(r"\w+(?:[-./]\w+)*")
STOPWORDS = frozenset(
    """
    a about all an and any are as at be been but by can could did do does each every find for from
    get give had has have how i if in into is it its list many me more most much my no not of on
    or our please show should so some tell than that the their them then there these they this
    those to us was we were what when where which who whom whose why will with would you your
    document documents file files page pages pdf
    """.split()
)


def tokenize(text: str) -> list[str]:
    return WORD.findall(text.lower())


def compounds(text: str) -> set[str]:
    return set(COMPOUND.findall(text.lower()))


def search_terms(question: str) -> list[str]:
    candidates = dict.fromkeys(COMPOUND.findall(question))
    terms = [term for term in candidates if term.lower() not in STOPWORDS and len(term) > 1]
    return sorted(terms, key=_specificity, reverse=True)[:MAX_TERMS]


def _specificity(term: str) -> tuple[bool, bool, int]:
    return any(map(str.isdigit, term)), term[1:] != term[1:].lower(), len(term)


class Bm25:
    SATURATION = 1.5
    LENGTH_WEIGHT = 0.75

    def __init__(self, texts: list[str]) -> None:
        self._counts = [Counter(tokenize(text)) for text in texts]
        self._lengths = [counts.total() for counts in self._counts]
        self._average_length = sum(self._lengths) / max(len(texts), 1) or 1.0
        self._frequency = Counter(token for counts in self._counts for token in counts)

    def scores(self, question: str) -> list[float]:
        tokens = {token for token in tokenize(question) if token not in STOPWORDS}
        return [
            sum(self._weight(token, counts, length) for token in tokens & counts.keys())
            for counts, length in zip(self._counts, self._lengths, strict=True)
        ]

    def _weight(self, token: str, counts: Counter[str], length: int) -> float:
        matches = self._frequency[token]
        rarity = math.log(1 + (len(self._counts) - matches + 0.5) / (matches + 0.5))
        relative_length = length / self._average_length
        damping = self.SATURATION * (1 - self.LENGTH_WEIGHT + self.LENGTH_WEIGHT * relative_length)
        occurrences = counts[token]
        return rarity * occurrences * (self.SATURATION + 1) / (occurrences + damping)
