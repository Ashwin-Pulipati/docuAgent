import pytest
from qdrant_client.models import PointStruct

from app.domain.scope import RetrievalScope
from app.rag.keywords import search_terms
from app.rag.ranking import EXCERPT_LENGTH, excerpt, reorder
from app.rag.retrieval import RetrievalService
from app.services.container import ServiceContainer
from app.settings import settings
from tests.rag_support import passage

pytestmark = pytest.mark.filterwarnings("ignore:Payload indexes have no effect")


class SkewedEmbedder:
    def embed(self, texts: list[str]) -> list[list[float]]:
        return [[1.0, 0.0] for _ in texts]


@pytest.fixture
def service() -> RetrievalService:
    services = ServiceContainer(
        settings.model_copy(update={"qdrant_url": ":memory:", "embed_dim": 2})
    )
    services.__dict__["embedder"] = SkewedEmbedder()
    services.vector_store.upsert(
        [
            PointStruct(
                id=number,
                vector=[1.0, number / 100],
                payload={
                    "doc_id": "invoices",
                    "sha256": "abc",
                    "source": "invoices.pdf",
                    "chunk_index": number,
                    "page_number": number + 1,
                    "text": f"Invoice INV-{2000 + number} total due {number * 10} dollars",
                },
            )
            for number in range(60)
        ]
    )
    return RetrievalService(services, lambda _: ["abc"])


def test_exact_codes_are_found_when_meaning_misses_them(service):
    question = "What is the total of invoice INV-2055?"
    [vector] = service.services.embedder.embed([question])
    semantic = service.services.vector_store.search(vector, 24, ["abc"])
    assert not any("INV-2055" in item["text"] for item in semantic)
    assert "INV-2055" in service.candidates(RetrievalScope(), question)[0]["text"]


def test_every_passage_is_read_in_order(service):
    pages = [item["page_number"] for item in service.everything(RetrievalScope())]
    assert pages == list(range(1, 61))


def test_filters_keep_other_content_out(service):
    store = service.services.vector_store
    assert store.search([1.0, 0.0], 5, ["other"]) == []
    assert store.search_terms([1.0, 0.0], ["INV-2001"], 5, ["other"]) == []
    assert store.read_all(["other"]) == []
    assert store.search_terms([1.0, 0.0], [], 5, ["abc"]) == []


def test_search_terms_put_codes_first_and_drop_filler():
    assert search_terms("What is the total of invoice INV-2055?") == [
        "INV-2055",
        "invoice",
        "total",
    ]


@pytest.mark.parametrize(
    ("ranking", "expected"),
    [([3, 1], [2, 0, 1]), ([9, 0, 2, 2], [1, 0, 2]), (None, [0, 1, 2]), (["x", True], [0, 1, 2])],
)
def test_reorder_tolerates_imperfect_rankings(ranking, expected):
    passages = [passage(str(number), number) for number in range(3)]
    assert [item["chunk_index"] for item in reorder(passages, ranking)] == expected


def test_excerpt_centres_on_the_match():
    text = "filler " * 400 + "code ZX-9 appears here " + "filler " * 400
    result = excerpt("Where is ZX-9?", passage(text))
    assert "ZX-9" in result
    assert len(result) <= EXCERPT_LENGTH


def test_library_without_documents_finds_nothing(service):
    empty = RetrievalService(service.services, lambda _: [])
    assert empty.candidates(RetrievalScope(), "INV-2001") == []
    assert empty.everything(RetrievalScope()) == []
