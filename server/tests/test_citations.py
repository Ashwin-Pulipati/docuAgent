import pytest

from app.domain.enums import CitationCheck
from app.rag.citations import UNKNOWN_SOURCE, CitationVerifier
from app.rag.passages import IMAGE_MARKER
from tests.rag_support import passage

REVENUE = "Revenue grew 12% to $4.2 million. Operating costs were re-\nduced in Q3."
PASSAGES = [
    passage(REVENUE, 0, page=3),
    passage("The termination clause requires “ninety days” notice – in writing.", 1, page=7),
    passage(f"{IMAGE_MARKER}\nA bar chart showing margin of 31 percent.", 2, page=8),
]


def check(quote: str, number: object = 1):
    [citation] = CitationVerifier(PASSAGES).verify([{"passage": number, "quote": quote}])
    return citation


@pytest.mark.parametrize(
    "quote",
    [
        "Revenue grew 12% to $4.2 million.",
        "revenue   GREW 12% to $4.2 million",
        "Operating costs were reduced in Q3",
        "Revenue grew … reduced in Q3",
    ],
)
def test_real_quotes_are_verified(quote):
    citation = check(quote)
    assert citation.verification == CitationCheck.VERIFIED
    assert citation.page_number == 3


@pytest.mark.parametrize(
    "quote",
    [
        "Revenue grew 12% to $42 million.",
        "Revenue grew 21% to $4.2 million.",
        "Revenue increased by twelve percent",
        "reduced in Q3 ... Revenue grew",
        "venue grew 12%",
        "",
        "…",
    ],
)
def test_altered_quotes_are_flagged(quote):
    assert check(quote).verification == CitationCheck.UNVERIFIED


def test_punctuation_styles_do_not_matter():
    citation = check('requires "ninety days" notice - in writing', 2)
    assert citation.verification == CitationCheck.VERIFIED


def test_quote_found_on_another_page_is_corrected():
    citation = check("The termination clause requires", 1)
    assert citation.verification == CitationCheck.VERIFIED
    assert citation.page_number == 7


def test_image_descriptions_are_labelled():
    assert check("margin of 31 percent", 3).verification == CitationCheck.IMAGE


@pytest.mark.parametrize("number", [99, 0, -1, None, "abc", 1.5])
def test_invented_passages_are_flagged(number):
    citation = check("Completely made up", number)
    assert citation.verification == CitationCheck.UNVERIFIED
    assert citation.source == UNKNOWN_SOURCE


@pytest.mark.parametrize("raw", [None, "text", [], ["x"], {"passage": 1}])
def test_malformed_citations_are_ignored(raw):
    assert CitationVerifier(PASSAGES).verify(raw) == []


def test_repeated_citations_are_merged():
    item = {"passage": 1, "quote": "Revenue grew 12%"}
    assert len(CitationVerifier(PASSAGES).verify([item, item])) == 1
