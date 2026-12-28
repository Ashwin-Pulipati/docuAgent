import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { ChatSummary, ChatThread, Document, Folder } from "@/lib/api";
import { chatStorage } from "@/lib/chat-storage";
import type { DeletionScope } from "@/lib/domain/workspace";
import { queryKeys } from "./query-keys";

const LIST_KEYS = [queryKeys.documents, queryKeys.folders, queryKeys.chats] as const;

export class WorkspaceCache {
  constructor(private readonly client: QueryClient) {}

  async addChat(chat: ChatSummary): Promise<void> {
    await this.client.cancelQueries({ queryKey: queryKeys.chats });
    this.forgetChat(chat.id);
    this.client.setQueryData<ChatThread>(queryKeys.chat(chat.id), { ...chat, messages: [] });
    this.client.setQueryData<ChatSummary[]>(
      queryKeys.chats,
      (chats) => chats && [chat, ...chats.filter(({ id }) => id !== chat.id)],
    );
  }

  async hide({ folderIds, documentIds, chatIds }: DeletionScope): Promise<() => void> {
    await Promise.all(LIST_KEYS.map((queryKey) => this.client.cancelQueries({ queryKey })));
    const lists = LIST_KEYS.map((key) => [key, this.client.getQueryData(key)] as const);
    const folders = new Set(folderIds);
    const documents = new Set(documentIds);
    const chats = new Set(chatIds);

    this.drop<Folder>(queryKeys.folders, ({ id }) => folders.has(id));
    this.drop<Document>(
      queryKeys.documents,
      ({ doc_id, folder_id }) =>
        documents.has(doc_id) || (folder_id !== null && folders.has(folder_id)),
    );
    this.drop<ChatSummary>(queryKeys.chats, ({ id }) => chats.has(id));

    return () => {
      for (const [key, list] of lists) this.client.setQueryData(key, list);
    };
  }

  async confirmDeleted(chatIds: readonly number[]): Promise<void> {
    await Promise.all(LIST_KEYS.map((queryKey) => this.client.invalidateQueries({ queryKey })));
    const chats = this.client.getQueryData<ChatSummary[]>(queryKeys.chats) ?? [];
    const remaining = new Set(chats.map(({ id }) => id));
    for (const id of chatIds) {
      if (!remaining.has(id)) this.forgetChat(id);
    }
  }

  private drop<T>(key: QueryKey, isDeleted: (item: T) => boolean): void {
    this.client.setQueryData<T[]>(key, (items) => items?.filter((item) => !isDeleted(item)));
  }

  private forgetChat(chatId: number): void {
    this.client.removeQueries({ queryKey: queryKeys.chat(chatId) });
    chatStorage.clear(chatId);
  }
}
