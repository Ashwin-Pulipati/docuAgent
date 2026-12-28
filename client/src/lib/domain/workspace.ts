import type { ChatSummary, Document, Folder } from "@/lib/api";
import { isActive, isReady } from "./documents";

export type ChatSource =
  | Readonly<{ kind: "document"; label: string; href: string; ready: boolean }>
  | Readonly<{ kind: "folder"; label: string; href: string; ready: boolean }>
  | Readonly<{ kind: "library"; label: string; href: string; ready: boolean }>;

export type DeletionScope = Readonly<{
  folderIds: readonly number[];
  documentIds: readonly string[];
  chatIds: readonly number[];
}>;

const LIBRARY_LABEL = "Entire library";

function groupBy<K, V>(items: readonly V[], keyOf: (item: V) => K | null): Map<K, V[]> {
  const groups = new Map<K, V[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key === null) continue;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export class Workspace {
  private readonly documentsById: Map<number, Document>;
  private readonly documentsByDocId: Map<string, Document>;
  private readonly documentsByFolder: Map<number, Document[]>;
  private readonly foldersById: Map<number, Folder>;
  private readonly chatsById: Map<number, ChatSummary>;
  private readonly chatsByParent: Map<number, ChatSummary[]>;
  private readonly chatsByDocument: Map<number, ChatSummary[]>;
  private readonly roots: readonly ChatSummary[];

  constructor(
    readonly documents: readonly Document[],
    readonly folders: readonly Folder[],
    readonly chats: readonly ChatSummary[],
  ) {
    this.documentsById = new Map(documents.map((document) => [document.id, document]));
    this.documentsByDocId = new Map(documents.map((document) => [document.doc_id, document]));
    this.documentsByFolder = groupBy(documents, (document) => document.folder_id);
    this.foldersById = new Map(folders.map((folder) => [folder.id, folder]));
    this.chatsById = new Map(chats.map((chat) => [chat.id, chat]));
    this.chatsByParent = groupBy(chats, (chat) => chat.parent_id);
    this.chatsByDocument = groupBy(chats, (chat) => this.documentOf(chat)?.id ?? null);
    this.roots = this.sortRootsByActivity();
  }

  folder(id: number | null): Folder | undefined {
    return id === null ? undefined : this.foldersById.get(id);
  }

  document(docId: string): Document | undefined {
    return this.documentsByDocId.get(docId);
  }

  documentsIn(folderId: number | null): readonly Document[] {
    if (folderId !== null) return this.documentsByFolder.get(folderId) ?? [];
    return this.documents.filter((document) => document.folder_id === null);
  }

  isFolderReady(folderId: number): boolean {
    const documents = this.documentsIn(folderId);
    return documents.some(isReady) && !documents.some(isActive);
  }

  chatsForDocument(documentId: number): readonly ChatSummary[] {
    return this.chatsByDocument.get(documentId) ?? [];
  }

  chatsForFolder(folderId: number): readonly ChatSummary[] {
    return this.chats.filter((chat) => chat.folder_id === folderId && !this.documentOf(chat));
  }

  deletionOf(selection: DeletionScope): DeletionScope {
    const documents = [
      ...selection.documentIds.flatMap((id) => this.document(id) ?? []),
      ...selection.folderIds.flatMap((id) => this.documentsIn(id)),
    ];
    const chatIds = [
      ...selection.chatIds,
      ...documents.flatMap(({ id }) => this.chatsForDocument(id)).map(({ id }) => id),
      ...selection.folderIds.flatMap((id) => this.chatsForFolder(id)).map(({ id }) => id),
    ];
    const branchIds = chatIds.flatMap((id) => this.descendantsOf(id)).map(({ id }) => id);
    return {
      folderIds: selection.folderIds,
      documentIds: [...new Set(documents.map(({ doc_id }) => doc_id))],
      chatIds: [...new Set([...chatIds, ...branchIds])],
    };
  }

  chat(id: number): ChatSummary | undefined {
    return this.chatsById.get(id);
  }

  branchesOf(chatId: number): readonly ChatSummary[] {
    return this.chatsByParent.get(chatId) ?? [];
  }

  descendantsOf(chatId: number): readonly ChatSummary[] {
    return this.branchesOf(chatId).flatMap((branch) => [branch, ...this.descendantsOf(branch.id)]);
  }

  ancestorsOf(chat: ChatSummary): readonly ChatSummary[] {
    const parent = this.parentOf(chat);
    return parent ? [parent, ...this.ancestorsOf(parent)] : [];
  }

  rootOf(chat: ChatSummary): ChatSummary {
    return this.ancestorsOf(chat).at(-1) ?? chat;
  }

  rootsByActivity(): readonly ChatSummary[] {
    return this.roots;
  }

  parentOf(chat: ChatSummary): ChatSummary | undefined {
    return chat.parent_id === null ? undefined : this.chatsById.get(chat.parent_id);
  }

  sourceOf(chat: ChatSummary): ChatSource {
    const document = this.documentOf(chat);
    if (document) {
      return {
        kind: "document",
        label: document.name,
        href: `/documents/${document.doc_id}`,
        ready: isReady(document),
      };
    }
    const folder = this.folder(chat.folder_id);
    if (folder) {
      return {
        kind: "folder",
        label: folder.name,
        href: `/folders/${folder.id}`,
        ready: this.isFolderReady(folder.id),
      };
    }
    return {
      kind: "library",
      label: LIBRARY_LABEL,
      href: "/",
      ready: this.documents.some(isReady),
    };
  }

  relatedTo(chat: ChatSummary): readonly ChatSummary[] {
    const source = this.sourceOf(chat);
    const root = this.rootOf(chat);
    return this.rootsByActivity().filter(
      (candidate) => candidate.id !== root.id && this.sourceOf(candidate).href === source.href,
    );
  }

  private sortRootsByActivity(): readonly ChatSummary[] {
    const lastActivity = (chat: ChatSummary) =>
      Math.max(
        ...[chat, ...this.descendantsOf(chat.id)].map(({ updated_at }) => Date.parse(updated_at)),
      );
    return this.chats
      .filter((chat) => !this.parentOf(chat))
      .map((chat) => ({ chat, activity: lastActivity(chat) }))
      .sort((left, right) => right.activity - left.activity)
      .map(({ chat }) => chat);
  }

  private documentOf(chat: ChatSummary): Document | undefined {
    let current: ChatSummary | undefined = chat;
    while (current) {
      if (current.document_id !== null) return this.documentsById.get(current.document_id);
      current = this.parentOf(current);
    }
    return undefined;
  }
}
