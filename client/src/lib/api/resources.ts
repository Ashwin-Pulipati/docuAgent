import { z } from "zod";
import type { HttpClient } from "./http-client";
import {
  acknowledgementSchema,
  capabilitiesSchema,
  chatMessageSchema,
  chatSummarySchema,
  chatThreadSchema,
  documentSchema,
  folderSchema,
  jobStatusSchema,
  queryReceiptSchema,
} from "./schemas";

abstract class ApiResource {
  constructor(protected readonly http: HttpClient) {}
}

export class SystemApi extends ApiResource {
  capabilities(signal?: AbortSignal) {
    return this.http.get("/capabilities", capabilitiesSchema, signal);
  }
}

export class FoldersApi extends ApiResource {
  list(signal?: AbortSignal) {
    return this.http.get("/folders", z.array(folderSchema), signal);
  }

  create(name: string) {
    return this.http.post("/folders", folderSchema, { name });
  }

  rename(id: number, name: string) {
    return this.http.patch(`/folders/${id}`, folderSchema, { name });
  }

  remove(id: number) {
    return this.http.delete(`/folders/${id}`, acknowledgementSchema);
  }
}

export type UploadTarget = Readonly<{ folderId?: number; folderName?: string }>;

export class DocumentsApi extends ApiResource {
  list(signal?: AbortSignal) {
    return this.http.get("/documents", z.array(documentSchema), signal);
  }

  upload(files: readonly File[], { folderId, folderName }: UploadTarget) {
    const form = new FormData();
    for (const file of files) form.append("files", file);
    if (folderId !== undefined) form.append("folder_id", String(folderId));
    if (folderName) form.append("folder_name", folderName);
    return this.http.upload("/documents", z.array(documentSchema), form);
  }

  rename(docId: string, name: string) {
    return this.http.patch(`/documents/${docId}`, documentSchema, { name });
  }

  move(docId: string, folderId: number | null) {
    return this.http.patch(`/documents/${docId}`, documentSchema, { folder_id: folderId });
  }

  retry(docId: string) {
    return this.http.post(`/documents/${docId}/retry`, documentSchema);
  }

  remove(docId: string) {
    return this.http.delete(`/documents/${docId}`, acknowledgementSchema);
  }
}

export type NewChat = Readonly<{
  folder_id?: number | null;
  document_id?: number | null;
  parent_id?: number | null;
}>;

export type ChatChanges = Readonly<{ title?: string; is_starred?: boolean }>;

export class ChatsApi extends ApiResource {
  list(signal?: AbortSignal) {
    return this.http.get("/chats", z.array(chatSummarySchema), signal);
  }

  get(id: number, signal?: AbortSignal) {
    return this.http.get(`/chats/${id}`, chatThreadSchema, signal);
  }

  create(chat: NewChat) {
    return this.http.post("/chats", chatSummarySchema, chat);
  }

  update(id: number, changes: ChatChanges) {
    return this.http.patch(`/chats/${id}`, chatSummarySchema, changes);
  }

  remove(id: number) {
    return this.http.delete(`/chats/${id}`, acknowledgementSchema);
  }

  react(messageId: number, emoji: string) {
    return this.http.post(`/chats/messages/${messageId}/reaction`, chatMessageSchema, { emoji });
  }
}

export type Question = Readonly<{
  question: string;
  thread_id: number;
  replace_message_id?: number;
}>;

export class QueriesApi extends ApiResource {
  ask(question: Question) {
    return this.http.post("/query", queryReceiptSchema, question);
  }

  cancel(queryId: string) {
    return this.http.post(`/query/${queryId}/cancel`, acknowledgementSchema);
  }

  status(eventId: string, signal?: AbortSignal) {
    return this.http.get(`/jobs/${eventId}`, jobStatusSchema, signal);
  }
}
