from __future__ import annotations

from sqlmodel import select

from app.domain.scope import RetrievalScope
from app.services.chat_service import ChatService
from app.services.models import ChatMessage


def seed_document(client, folder_id=None) -> dict:
    data = {"folder_id": folder_id} if folder_id else {}
    files = [("files", ("a.pdf", b"%PDF-1.7", "application/pdf"))]
    return client.post("/documents", files=files, data=data).json()[0]


def ask(client, thread_id: int, question: str, **extra):
    return client.post("/query", json={"question": question, "thread_id": thread_id, **extra})


def test_document_chat_queries_only_its_document(client, bus):
    document = seed_document(client)
    chat = client.post("/chats", json={"document_id": document["id"]}).json()
    assert ask(client, chat["id"], "What is this?").status_code == 200
    data = bus.events[-1].data
    assert data["doc_id"] == document["doc_id"]
    assert data["folder_id"] is None


def test_branch_inherits_scope(client, session):
    folder = client.post("/folders", json={"name": "Reports"}).json()
    document = seed_document(client, folder["id"])
    parent = client.post(
        "/chats", json={"document_id": document["id"], "folder_id": folder["id"]}
    ).json()
    branch = client.post("/chats", json={"parent_id": parent["id"]}).json()
    assert branch["document_id"] == document["id"]
    assert branch["folder_id"] == folder["id"]
    assert ChatService(session).scope_of(branch["id"]) == RetrievalScope(doc_id=document["doc_id"])


def test_folder_and_library_scopes(client, session):
    folder = client.post("/folders", json={"name": "Reports"}).json()
    folder_chat = client.post("/chats", json={"folder_id": folder["id"]}).json()
    library_chat = client.post("/chats", json={}).json()
    service = ChatService(session)
    assert service.scope_of(folder_chat["id"]) == RetrievalScope(folder_id=folder["id"])
    assert service.scope_of(library_chat["id"]) == RetrievalScope()
    assert len(client.get("/chats").json()) == 2


def test_first_question_titles_the_chat(client):
    chat = client.post("/chats", json={}).json()
    assert chat["title"] == "New Chat"
    ask(client, chat["id"], "Summarise   the revenue section " + "x" * 80)
    title = client.get(f"/chats/{chat['id']}").json()["title"]
    assert title.startswith("Summarise the revenue section")
    assert len(title) <= 60


def test_custom_title_is_preserved(client):
    chat = client.post("/chats", json={"title": "Audit"}).json()
    ask(client, chat["id"], "Hello?")
    assert client.get(f"/chats/{chat['id']}").json()["title"] == "Audit"


def test_editing_replaces_the_question_and_everything_after(client, session):
    chat = client.post("/chats", json={}).json()
    ask(client, chat["id"], "First")
    ChatService(session).answer(chat["id"], "Answer one", [], None)
    ask(client, chat["id"], "Second")
    ChatService(session).answer(chat["id"], "Answer two", [], None)
    second = client.get(f"/chats/{chat['id']}").json()["messages"][2]

    assert ask(client, chat["id"], "Edited", replace_message_id=second["id"]).status_code == 200
    contents = [m["content"] for m in client.get(f"/chats/{chat['id']}").json()["messages"]]
    assert contents == ["First", "Answer one", "Edited"]


def test_cannot_replace_message_from_another_chat(client):
    first = client.post("/chats", json={}).json()
    second = client.post("/chats", json={}).json()
    ask(client, first["id"], "Keep me")
    message = client.get(f"/chats/{first['id']}").json()["messages"][0]
    response = ask(client, second["id"], "Hijack", replace_message_id=message["id"])
    assert response.status_code == 404
    assert len(client.get(f"/chats/{first['id']}").json()["messages"]) == 1


def test_failed_submission_withdraws_the_question(client, bus):
    chat = client.post("/chats", json={}).json()
    bus.failing = True
    assert ask(client, chat["id"], "Lost?").status_code == 502
    assert client.get(f"/chats/{chat['id']}").json()["messages"] == []


def test_reaction_toggle_persists(client, session):
    chat = client.post("/chats", json={}).json()
    ask(client, chat["id"], "Hello?")
    ChatService(session).answer(chat["id"], "Hi", [], "👍")
    message_id = client.get(f"/chats/{chat['id']}").json()["messages"][0]["id"]

    def react() -> list:
        client.post(f"/chats/messages/{message_id}/reaction", json={"emoji": "👍"})
        session.expire_all()
        return client.get(f"/chats/{chat['id']}").json()["messages"][0]["reactions"]

    assert react() == [{"emoji": "👍", "count": 2, "user_reacted": True}]
    assert react() == [{"emoji": "👍", "count": 1, "user_reacted": False}]


def test_cancel_emits_matching_event(client, bus):
    chat = client.post("/chats", json={}).json()
    query_id = ask(client, chat["id"], "Stop me").json()["query_id"]
    assert client.post(f"/query/{query_id}/cancel").status_code == 200
    assert bus.events[-1].name == "rag/agent_query.cancelled"
    assert bus.events[-1].data == {"query_id": query_id}


def test_missing_chat_returns_404(client):
    assert client.get("/chats/404").status_code == 404
    assert ask(client, 404, "Anyone?").status_code == 404


def test_capabilities_reflect_scanning_flag(client):
    assert client.get("/capabilities").json() == {
        "malware_scanning": False,
        "max_upload_mb": 1,
        "max_folder_documents": 3,
    }


def test_memory_holds_earlier_messages_only(client, session, bus):
    chat = client.post("/chats", json={}).json()
    ask(client, chat["id"], "First")
    ChatService(session).answer(chat["id"], "Answer one", [], None)
    ask(client, chat["id"], "And the second?")
    memory = ChatService(session).recall(chat["id"], bus.events[-1].data["message_id"])
    assert [turn["content"] for turn in memory] == ["First", "Answer one"]


def test_branch_remembers_where_it_started(client, session, bus):
    parent = client.post("/chats", json={}).json()
    ask(client, parent["id"], "Before the branch")
    branch = client.post("/chats", json={"parent_id": parent["id"]}).json()
    ask(client, parent["id"], "After the branch")
    ask(client, branch["id"], "Follow-up")
    memory = ChatService(session).recall(branch["id"], bus.events[-1].data["message_id"])
    assert [turn["content"] for turn in memory] == ["Before the branch"]


def test_citation_checks_reach_the_client(client, session):
    chat = client.post("/chats", json={}).json()
    citations = [
        {"chunk_id": "1", "source": "a.pdf", "quote": "x", "verification": "unverified"},
        {"chunk_id": "2", "source": "a.pdf", "quote": "older answer"},
    ]
    ChatService(session).answer(chat["id"], "Hi", citations, None)
    [message] = client.get(f"/chats/{chat['id']}").json()["messages"]
    assert [item["verification"] for item in message["citations"]] == ["unverified", None]


def test_deleting_a_chat_removes_every_branch_and_message(client, session):
    root = client.post("/chats", json={}).json()
    branch = client.post("/chats", json={"parent_id": root["id"]}).json()
    nested = client.post("/chats", json={"parent_id": branch["id"]}).json()
    other = client.post("/chats", json={}).json()
    for chat in (root, branch, nested, other):
        ask(client, chat["id"], "Hello?")
    assert client.delete(f"/chats/{root['id']}").status_code == 200
    assert [chat["id"] for chat in client.get("/chats").json()] == [other["id"]]
    messages = session.exec(select(ChatMessage)).all()
    assert [message.thread_id for message in messages] == [other["id"]]


def test_deleting_a_branch_keeps_the_original(client):
    root = client.post("/chats", json={}).json()
    branch = client.post("/chats", json={"parent_id": root["id"]}).json()
    client.delete(f"/chats/{branch['id']}")
    assert [chat["id"] for chat in client.get("/chats").json()] == [root["id"]]


def test_late_answer_does_not_revive_a_deleted_chat(client, session):
    chat = client.post("/chats", json={}).json()
    ask(client, chat["id"], "Hello?")
    client.delete(f"/chats/{chat['id']}")
    assert ChatService(session).answer(chat["id"], "Too late", [], None) is None
    assert client.get("/chats").json() == []
