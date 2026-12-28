from __future__ import annotations

from collections.abc import Sequence

from sqlmodel import Session

from app.domain.enums import MessageRole
from app.domain.errors import NotFoundError
from app.domain.scope import RetrievalScope
from app.rag.passages import Turn
from app.services.models import ChatMessage, ChatThread
from app.services.repositories import ChatRepo

DEFAULT_TITLE = "New Chat"
MAX_GENERATED_TITLE_LENGTH = 60
MEMORY_MESSAGES = 8
MEMORY_MESSAGE_CHARS = 1500


class ChatService:
    def __init__(self, session: Session) -> None:
        self.chats = ChatRepo(session)

    def list_threads(
        self, folder_id: int | None = None, document_id: int | None = None
    ) -> Sequence[ChatThread]:
        return self.chats.list_threads(folder_id, document_id)

    def get(self, thread_id: int) -> ChatThread:
        thread = self.chats.get_thread(thread_id)
        if thread is None:
            raise NotFoundError("Chat not found")
        return thread

    def create(
        self,
        *,
        title: str | None,
        folder_id: int | None,
        document_id: int | None,
        parent_id: int | None,
        is_starred: bool,
    ) -> ChatThread:
        if parent_id is not None:
            parent = self.get(parent_id)
            document_id = document_id or parent.document_id
            folder_id = folder_id or parent.folder_id
        return self.chats.create_thread(
            title=title or DEFAULT_TITLE,
            folder_id=folder_id,
            document_id=document_id,
            parent_id=parent_id,
            is_starred=is_starred,
        )

    def update(self, thread_id: int, title: str | None, is_starred: bool | None) -> ChatThread:
        return self.chats.update_thread(self.get(thread_id), title, is_starred)

    def delete(self, thread_id: int) -> None:
        self.chats.delete_thread(thread_id)

    def ask(self, thread_id: int, question: str, replace_message_id: int | None) -> ChatMessage:
        thread = self.get(thread_id)
        if replace_message_id is not None:
            replaced = self.chats.get_message(replace_message_id)
            if replaced is None or replaced.thread_id != thread_id:
                raise NotFoundError("Message not found")
            self.chats.truncate_from(thread_id, replace_message_id)
        if thread.title == DEFAULT_TITLE:
            thread.title = self._title_from(question)
        return self.chats.add_message(thread, MessageRole.USER, question)

    def withdraw(self, message: ChatMessage) -> None:
        self.chats.delete_message(message)

    def answer(
        self, thread_id: int, content: str, citations: list[dict], reaction: str | None
    ) -> int | None:
        thread = self.chats.get_thread(thread_id)
        if thread is None:
            return None
        question = self.chats.latest_message(thread_id, MessageRole.USER)
        message = self.chats.add_message(thread, MessageRole.AGENT, content, citations)
        message_id = message.id
        if reaction and question is not None:
            self.chats.toggle_reaction(question, reaction, MessageRole.AGENT)
        return message_id

    def recall(self, thread_id: int, before_message_id: int) -> list[Turn]:
        thread = self.chats.get_thread(thread_id)
        if thread is None:
            return []
        messages = [item for item in thread.messages if (item.id or 0) < before_message_id]
        while thread.parent is not None and len(messages) < MEMORY_MESSAGES:
            branched_at = thread.created_at
            thread = thread.parent
            messages = [
                item for item in thread.messages if item.created_at <= branched_at
            ] + messages
        return [
            {"role": item.role, "content": item.content[:MEMORY_MESSAGE_CHARS]}
            for item in messages[-MEMORY_MESSAGES:]
        ]

    def react(self, message_id: int, emoji: str) -> ChatMessage:
        message = self.chats.get_message(message_id)
        if message is None:
            raise NotFoundError("Message not found")
        return self.chats.toggle_reaction(message, emoji, MessageRole.USER)

    def scope_of(self, thread_id: int) -> RetrievalScope:
        thread = self.get(thread_id)
        ancestor: ChatThread | None = thread
        while ancestor is not None:
            if ancestor.document is not None:
                return RetrievalScope(doc_id=ancestor.document.doc_id)
            ancestor = ancestor.parent
        return RetrievalScope(folder_id=thread.folder_id)

    @staticmethod
    def _title_from(question: str) -> str:
        title = " ".join(question.split())
        if len(title) <= MAX_GENERATED_TITLE_LENGTH:
            return title
        return f"{title[: MAX_GENERATED_TITLE_LENGTH - 1].rstrip()}…"
