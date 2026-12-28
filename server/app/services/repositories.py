from __future__ import annotations

import uuid
from collections.abc import Sequence
from copy import deepcopy

from sqlalchemy import ColumnElement, Delete, Update
from sqlmodel import Session, SQLModel, col, delete, desc, select, update

from app.domain.enums import DocumentStatus, MessageRole
from app.domain.scope import RetrievalScope
from app.services.models import ChatMessage, ChatThread, Document, Folder, utc_now
from app.services.storage import StoredFile


class Repository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def _save[ModelT: SQLModel](self, entity: ModelT) -> ModelT:
        self.session.add(entity)
        self.session.commit()
        return entity

    def _delete_threads(self, condition: ColumnElement[bool]) -> None:
        tree = select(col(ChatThread.id)).where(condition).cte("tree", recursive=True)
        tree = tree.union(
            select(col(ChatThread.id)).join(tree, col(ChatThread.parent_id) == tree.c.id)
        )
        locked = (
            select(col(ChatThread.id))
            .where(col(ChatThread.id).in_(select(tree.c.id)))
            .order_by(col(ChatThread.id))
            .with_for_update()
        )
        doomed = self.session.exec(locked).all()
        if doomed:
            self._execute(delete(ChatMessage).where(col(ChatMessage.thread_id).in_(doomed)))
            self._execute(delete(ChatThread).where(col(ChatThread.id).in_(doomed)))

    def _execute(self, statement: Delete | Update) -> bool:
        return bool(self.session.exec(statement).rowcount)


class FolderRepo(Repository):
    def create(self, name: str) -> Folder:
        return self._save(Folder(name=name))

    def get(self, folder_id: int) -> Folder | None:
        return self.session.get(Folder, folder_id)

    def get_by_name(self, name: str) -> Folder | None:
        return self.session.exec(select(Folder).where(Folder.name == name)).first()

    def list_all(self) -> Sequence[Folder]:
        return self.session.exec(select(Folder).order_by(desc(col(Folder.created_at)))).all()

    def rename(self, folder: Folder, name: str) -> Folder:
        folder.name = name
        return self._save(folder)

    def delete(self, folder_id: int) -> None:
        inside = select(Document.id).where(Document.folder_id == folder_id)
        in_folder = col(ChatThread.folder_id) == folder_id
        about_inside = col(ChatThread.document_id).in_(inside)
        self._delete_threads(
            about_inside | (in_folder & col(ChatThread.document_id).is_(None)),
        )
        current_folder = (
            select(Document.folder_id)
            .where(Document.id == col(ChatThread.document_id))
            .scalar_subquery()
        )
        self._execute(update(ChatThread).where(in_folder).values(folder_id=current_folder))
        self._execute(delete(Document).where(col(Document.folder_id) == folder_id))
        self._execute(delete(Folder).where(col(Folder.id) == folder_id))
        self.session.commit()


class DocumentRepo(Repository):
    def get_by_doc_id(self, doc_id: str) -> Document | None:
        return self.session.exec(select(Document).where(Document.doc_id == doc_id)).first()

    def list_all(self) -> Sequence[Document]:
        return self.session.exec(select(Document).order_by(desc(col(Document.created_at)))).all()

    def list_by_folder(self, folder_id: int) -> Sequence[Document]:
        return self.session.exec(select(Document).where(Document.folder_id == folder_id)).all()

    def content_exists(self, sha256: str) -> bool:
        statement = select(Document.id).where(Document.sha256 == sha256).limit(1)
        return self.session.exec(statement).first() is not None

    def create_all(self, files: Sequence[StoredFile], folder_id: int | None) -> list[Document]:
        processed = self._processed_chunks({file.sha256 for file in files})
        documents = [
            Document(
                doc_id=str(uuid.uuid4()),
                source_filename=file.filename,
                sha256=file.sha256,
                storage_path=file.path,
                size_bytes=file.size_bytes,
                folder_id=folder_id,
                status=self._initial_status(file.sha256, processed),
                ingested_chunks=processed.get(file.sha256, 0),
            )
            for file in files
        ]
        self.session.add_all(documents)
        self.session.commit()
        return documents

    def set_status(self, doc_id: str, status: DocumentStatus, chunks: int | None = None) -> bool:
        values: dict[str, str | int] = {"status": status.value}
        if chunks is not None:
            values["ingested_chunks"] = chunks
        found = self._execute(
            update(Document).where(col(Document.doc_id) == doc_id).values(**values)
        )
        self.session.commit()
        return found

    def requeue(self, document: Document) -> Document:
        processed = self._processed_chunks({document.sha256})
        document.status = self._initial_status(document.sha256, processed)
        document.ingested_chunks = processed.get(document.sha256, 0)
        return self._save(document)

    def rename(self, document: Document, name: str) -> Document:
        document.source_filename = name
        return self._save(document)

    def move(self, document: Document, folder_id: int | None) -> Document:
        document.folder_id = folder_id
        self._execute(
            update(ChatThread)
            .where(col(ChatThread.document_id) == document.id)
            .values(folder_id=folder_id)
        )
        return self._save(document)

    def delete(self, document: Document) -> None:
        self._delete_threads(col(ChatThread.document_id) == document.id)
        self._execute(delete(Document).where(col(Document.id) == document.id))
        self.session.commit()

    def content_hashes(self, scope: RetrievalScope) -> list[str]:
        statement = select(Document.sha256).distinct()
        if scope.doc_id:
            statement = statement.where(Document.doc_id == scope.doc_id)
        elif scope.folder_id:
            statement = statement.where(Document.folder_id == scope.folder_id)
        return list(self.session.exec(statement).all())

    def _processed_chunks(self, sha256s: set[str]) -> dict[str, int]:
        statement = select(Document.sha256, Document.ingested_chunks).where(
            col(Document.sha256).in_(sha256s), Document.status == DocumentStatus.INGESTED.value
        )
        return dict(self.session.exec(statement).all())

    @staticmethod
    def _initial_status(sha256: str, processed: dict[str, int]) -> str:
        is_processed = sha256 in processed
        return (DocumentStatus.INGESTED if is_processed else DocumentStatus.UPLOADED).value


class ChatRepo(Repository):
    def create_thread(
        self,
        *,
        title: str,
        folder_id: int | None,
        document_id: int | None,
        parent_id: int | None,
        is_starred: bool,
    ) -> ChatThread:
        return self._save(
            ChatThread(
                title=title,
                folder_id=folder_id,
                document_id=document_id,
                parent_id=parent_id,
                is_starred=is_starred,
            )
        )

    def get_thread(self, thread_id: int) -> ChatThread | None:
        return self.session.get(ChatThread, thread_id)

    def list_threads(
        self, folder_id: int | None = None, document_id: int | None = None
    ) -> Sequence[ChatThread]:
        statement = select(ChatThread).order_by(desc(col(ChatThread.updated_at)))
        if folder_id is not None:
            statement = statement.where(ChatThread.folder_id == folder_id)
        if document_id is not None:
            statement = statement.where(ChatThread.document_id == document_id)
        return self.session.exec(statement).all()

    def update_thread(
        self, thread: ChatThread, title: str | None = None, is_starred: bool | None = None
    ) -> ChatThread:
        if title is not None:
            thread.title = title
        if is_starred is not None:
            thread.is_starred = is_starred
        return self._save(thread)

    def delete_thread(self, thread_id: int) -> None:
        self._delete_threads(col(ChatThread.id) == thread_id)
        self.session.commit()

    def add_message(
        self,
        thread: ChatThread,
        role: MessageRole,
        content: str,
        citations: list[dict] | None = None,
    ) -> ChatMessage:
        thread.updated_at = utc_now()
        self.session.add(thread)
        return self._save(
            ChatMessage(
                thread_id=self._identity(thread),
                role=role.value,
                content=content,
                citations=citations,
            )
        )

    def get_message(self, message_id: int) -> ChatMessage | None:
        return self.session.get(ChatMessage, message_id)

    def latest_message(self, thread_id: int, role: MessageRole) -> ChatMessage | None:
        statement = (
            select(ChatMessage)
            .where(ChatMessage.thread_id == thread_id, ChatMessage.role == role.value)
            .order_by(desc(col(ChatMessage.id)))
            .limit(1)
        )
        return self.session.exec(statement).first()

    def truncate_from(self, thread_id: int, message_id: int) -> None:
        self._execute(
            delete(ChatMessage).where(
                col(ChatMessage.thread_id) == thread_id, col(ChatMessage.id) >= message_id
            )
        )

    def delete_message(self, message: ChatMessage) -> None:
        self.session.delete(message)
        self.session.commit()

    def toggle_reaction(self, message: ChatMessage, emoji: str, role: MessageRole) -> ChatMessage:
        reactions = deepcopy(message.reactions or [])
        reaction = next((item for item in reactions if item["emoji"] == emoji), None)
        is_user = role is MessageRole.USER

        if reaction is None:
            reactions.append({"emoji": emoji, "count": 1, "user_reacted": is_user})
        elif is_user and reaction.get("user_reacted"):
            reaction["count"] -= 1
            reaction["user_reacted"] = False
        else:
            reaction["count"] += 1
            reaction["user_reacted"] = is_user or bool(reaction.get("user_reacted"))

        message.reactions = [item for item in reactions if item["count"] > 0]
        return self._save(message)

    @staticmethod
    def _identity(thread: ChatThread) -> int:
        if thread.id is None:
            raise ValueError("Chat thread has not been persisted")
        return thread.id
