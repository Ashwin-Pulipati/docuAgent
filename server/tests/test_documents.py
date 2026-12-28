from __future__ import annotations

import pytest

from app.domain.enums import DocumentStatus, WorkflowEvent
from app.domain.errors import MalwareDetectedError
from app.domain.scope import RetrievalScope
from app.services.content_purger import ContentRef
from app.services.repositories import DocumentRepo
from app.services.scanner import FileScanner
from app.workflows.inngest_pdf import PdfIngestion, PdfSource
from app.workflows.purge_content import purge


def pdf(name: str, body: bytes = b"content") -> tuple[str, tuple[str, bytes, str]]:
    return ("files", (name, b"%PDF-1.7\n" + body, "application/pdf"))


def upload(client, *files, **data):
    return client.post("/documents", files=list(files), data=data)


def test_upload_queues_each_document(client, bus):
    response = upload(client, pdf("a.pdf", b"a"), pdf("b.pdf", b"b"))
    assert response.status_code == 200
    assert [item["name"] for item in response.json()] == ["a.pdf", "b.pdf"]
    assert response.json()[0]["created_at"].endswith("Z")
    assert len(bus.events) == 2


def test_upload_rejects_content_that_is_not_pdf(client, bus):
    response = client.post("/documents", files=[("files", ("a.pdf", b"MZ", "application/pdf"))])
    assert response.status_code == 400
    assert client.get("/documents").json() == []
    assert bus.events == []


def test_upload_rejects_oversized_file(client):
    assert upload(client, pdf("big.pdf", b"0" * (1024 * 1024))).status_code == 413


def test_batch_over_folder_limit_stores_nothing(client):
    files = [pdf(f"{index}.pdf", str(index).encode()) for index in range(4)]
    response = upload(client, *files, folder_name="Reports")
    assert response.status_code == 400
    assert client.get("/documents").json() == []
    assert client.get("/folders").json() == []


def test_malware_blocks_the_whole_batch(client, monkeypatch):
    def reject(self, filename, content):
        if filename == "bad.pdf":
            raise MalwareDetectedError("Malware detected in bad.pdf. Upload rejected.")

    monkeypatch.setattr(FileScanner, "scan", reject)
    response = upload(client, pdf("good.pdf", b"1"), pdf("bad.pdf", b"2"))
    assert response.status_code == 400
    assert "Malware" in response.json()["detail"]
    assert client.get("/documents").json() == []


def test_unreachable_scanner_fails_closed(client, services):
    services.scanner.enabled = True
    services.scanner._port = 1
    assert upload(client, pdf("a.pdf")).status_code == 503


def test_queue_failure_marks_documents_failed(client, bus):
    bus.failing = True
    assert upload(client, pdf("a.pdf")).status_code == 502
    assert client.get("/documents").json()[0]["status"] == "failed"


def test_shared_content_survives_until_last_copy_is_deleted(client, session, services):
    first = upload(client, pdf("a.pdf")).json()[0]
    DocumentRepo(session).set_status(first["doc_id"], DocumentStatus.INGESTED, 4)
    second = upload(client, pdf("copy.pdf")).json()[0]
    assert second["status"] == "ingested"
    assert second["ingested_chunks"] == 4
    second_ref = DocumentRepo(session).get_by_doc_id(second["doc_id"])
    assert second_ref is not None

    reference = ContentRef(second_ref.sha256, second_ref.storage_path)
    client.delete(f"/documents/{first['doc_id']}")
    purge(services, reference)
    assert services.vector_store.deleted == []
    assert services.storage.exists(reference.storage_path)

    client.delete(f"/documents/{second['doc_id']}")
    purge(services, reference)
    assert services.vector_store.deleted == [reference.sha256]
    assert not services.storage.exists(reference.storage_path)


def test_deleting_document_removes_its_conversations(client):
    document = upload(client, pdf("a.pdf")).json()[0]
    parent = client.post("/chats", json={"document_id": document["id"]}).json()
    client.post("/chats", json={"parent_id": parent["id"]})
    client.post("/query", json={"question": "Why?", "thread_id": parent["id"]})
    assert client.delete(f"/documents/{document['doc_id']}").status_code == 200
    assert client.get("/chats").json() == []


def test_moving_document_carries_its_conversations(client):
    source = client.post("/folders", json={"name": "Source"}).json()
    target = client.post("/folders", json={"name": "Target"}).json()
    document = upload(client, pdf("a.pdf"), folder_id=source["id"]).json()[0]
    chat = client.post(
        "/chats", json={"document_id": document["id"], "folder_id": source["id"]}
    ).json()

    moved = client.patch(f"/documents/{document['doc_id']}", json={"folder_id": target["id"]})
    assert moved.json()["folder_id"] == target["id"]
    assert client.delete(f"/folders/{source['id']}").status_code == 200
    assert client.get(f"/chats/{chat['id']}").json()["folder_id"] == target["id"]


def test_deleting_folder_removes_documents_and_folder_chats(client, bus):
    folder = client.post("/folders", json={"name": "Reports"}).json()
    document = upload(client, pdf("a.pdf"), folder_id=folder["id"]).json()[0]
    client.post("/chats", json={"folder_id": folder["id"]})
    client.post("/chats", json={"folder_id": folder["id"], "document_id": document["id"]})
    library_chat = client.post("/chats", json={}).json()

    assert client.delete(f"/folders/{folder['id']}").status_code == 200
    assert client.get("/documents").json() == []
    assert [item["id"] for item in client.get("/chats").json()] == [library_chat["id"]]
    assert [event.name for event in bus.events][-1] == WorkflowEvent.PURGE_CONTENT.value


@pytest.mark.parametrize("name", ["report.txt", ".pdf", "   "])
def test_rename_rejects_invalid_names(client, name):
    document = upload(client, pdf("a.pdf")).json()[0]
    response = client.patch(f"/documents/{document['doc_id']}", json={"name": name})
    assert response.status_code in (400, 422)


def test_move_to_missing_folder_is_rejected(client):
    document = upload(client, pdf("a.pdf")).json()[0]
    response = client.patch(f"/documents/{document['doc_id']}", json={"folder_id": 99})
    assert response.status_code == 404


def test_failed_document_can_be_retried(client, bus):
    bus.failing = True
    upload(client, pdf("a.pdf"))
    [document] = client.get("/documents").json()
    bus.failing = False
    response = client.post(f"/documents/{document['doc_id']}/retry")
    assert response.json()["status"] == "uploaded"
    assert [event.data["doc_id"] for event in bus.events] == [document["doc_id"]]


def test_retry_that_cannot_be_queued_stays_failed(client, bus):
    bus.failing = True
    upload(client, pdf("a.pdf"))
    [document] = client.get("/documents").json()
    assert client.post(f"/documents/{document['doc_id']}/retry").status_code == 502
    assert client.get("/documents").json()[0]["status"] == "failed"


def test_retry_reuses_an_identical_processed_document(client, session, bus):
    first, second = upload(client, pdf("a.pdf"), pdf("copy.pdf")).json()
    DocumentRepo(session).set_status(first["doc_id"], DocumentStatus.FAILED)
    DocumentRepo(session).set_status(second["doc_id"], DocumentStatus.INGESTED, 4)
    retried = client.post(f"/documents/{first['doc_id']}/retry").json()
    assert (retried["status"], retried["ingested_chunks"]) == ("ingested", 4)
    assert len(bus.events) == 2


def test_only_failed_documents_with_a_stored_file_can_be_retried(client, session, services):
    document = upload(client, pdf("a.pdf")).json()[0]
    url = f"/documents/{document['doc_id']}/retry"
    assert client.post(url).status_code == 400
    DocumentRepo(session).set_status(document["doc_id"], DocumentStatus.FAILED)
    stored = DocumentRepo(session).get_by_doc_id(document["doc_id"])
    assert stored is not None
    services.storage.delete(stored.storage_path)
    response = client.post(url)
    assert response.status_code == 400
    assert "Upload it again" in response.json()["detail"]
    assert client.post("/documents/missing/retry").status_code == 404


def test_content_is_purged_directly_when_the_queue_is_offline(client, bus, services):
    document = upload(client, pdf("a.pdf")).json()[0]
    bus.failing = True
    assert client.delete(f"/documents/{document['doc_id']}").status_code == 200
    assert len(services.vector_store.deleted) == 1


def test_document_deleted_during_processing_leaves_no_content(client, services):
    document = upload(client, pdf("a.pdf")).json()[0]
    client.delete(f"/documents/{document['doc_id']}")
    source = PdfSource(doc_id=document["doc_id"], pdf_path="a.pdf", source_id="a.pdf", sha256="abc")
    PdfIngestion(source, services).complete(3)
    assert services.vector_store.deleted == ["abc"]


def test_deleting_folder_keeps_chats_whose_document_lives_elsewhere(client):
    folder = client.post("/folders", json={"name": "Old"}).json()
    document = upload(client, pdf("a.pdf")).json()[0]
    chat = client.post(
        "/chats", json={"document_id": document["id"], "folder_id": folder["id"]}
    ).json()
    assert client.delete(f"/folders/{folder['id']}").status_code == 200
    assert client.get(f"/chats/{chat['id']}").json()["folder_id"] is None


def test_only_existing_documents_can_be_searched(client, session):
    folder = client.post("/folders", json={"name": "Reports"}).json()
    kept = upload(client, pdf("a.pdf", b"a"), folder_id=folder["id"]).json()[0]
    gone = upload(client, pdf("b.pdf", b"b")).json()[0]
    find = DocumentRepo(session).content_hashes
    assert len(find(RetrievalScope())) == 2
    client.delete(f"/documents/{gone['doc_id']}")
    assert find(RetrievalScope()) == find(RetrievalScope(doc_id=kept["doc_id"]))
    assert find(RetrievalScope()) == find(RetrievalScope(folder_id=folder["id"]))
    assert find(RetrievalScope(doc_id=gone["doc_id"])) == []


def test_failed_processing_of_a_deleted_document_leaves_no_content(client, services):
    document = upload(client, pdf("a.pdf")).json()[0]
    client.delete(f"/documents/{document['doc_id']}")
    source = PdfSource(doc_id=document["doc_id"], pdf_path="a.pdf", source_id="a.pdf", sha256="abc")
    PdfIngestion(source, services).fail()
    assert services.vector_store.deleted == ["abc"]
