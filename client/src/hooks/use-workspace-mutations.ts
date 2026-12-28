import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, type ChatChanges, type ChatSummary, type Document, type NewChat } from "@/lib/api";
import type { DeletionScope } from "@/lib/domain/workspace";
import { pluralize } from "@/lib/format";
import { queryKeys } from "./query-keys";
import { WorkspaceCache } from "./workspace-cache";

type Deletion = Readonly<{
  requested: DeletionScope;
  removed: DeletionScope;
  label: string;
}>;

function useInvalidate(...keys: QueryKey[]) {
  const client = useQueryClient();
  return () => Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
}

async function runAll(requests: readonly Promise<unknown>[], action: string) {
  const results = await Promise.allSettled(requests);
  const failures = results.filter(({ status }) => status === "rejected").length;
  if (failures > 0) {
    throw new Error(`${pluralize(failures, "item")} of ${results.length} could not be ${action}.`);
  }
}

export function useCreateFolder() {
  return useMutation({
    mutationFn: (name: string) => api.folders.create(name),
    onSuccess: (folder) => toast.success(`Folder “${folder.name}” created`),
    onSettled: useInvalidate(queryKeys.folders),
  });
}

export function useRenameFolder() {
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => api.folders.rename(id, name),
    onSuccess: () => toast.success("Folder renamed"),
    onSettled: useInvalidate(queryKeys.folders),
  });
}

export function useRenameDocument() {
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => api.documents.rename(id, name),
    onSuccess: () => toast.success("Document renamed"),
    onSettled: useInvalidate(queryKeys.documents),
  });
}

export function useRetryDocument() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.documents.retry(id),
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: queryKeys.documents });
      client.setQueryData<Document[]>(queryKeys.documents, (documents) =>
        documents?.map((document) =>
          document.doc_id === id ? { ...document, status: "uploaded" } : document,
        ),
      );
    },
    onSettled: useInvalidate(queryKeys.documents),
  });
}

export function useMoveDocuments() {
  return useMutation({
    mutationFn: ({ ids, folderId }: { ids: readonly string[]; folderId: number | null }) =>
      runAll(
        ids.map((id) => api.documents.move(id, folderId)),
        "moved",
      ),
    onSuccess: (_, { ids }) => toast.success(`${pluralize(ids.length, "document")} moved`),
    onSettled: useInvalidate(queryKeys.documents, queryKeys.chats),
  });
}

export function useDeletion() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ requested }: Deletion) =>
      runAll(
        [
          ...requested.chatIds.map((id) => api.chats.remove(id)),
          ...requested.documentIds.map((id) => api.documents.remove(id)),
          ...requested.folderIds.map((id) => api.folders.remove(id)),
        ],
        "deleted",
      ),
    onMutate: async ({ removed }) => ({ restore: await new WorkspaceCache(client).hide(removed) }),
    onSuccess: (_, { label }) => toast.success(`${label} deleted`),
    onError: (_error, _deletion, context) => context?.restore(),
    onSettled: (_data, _error, { removed }) =>
      new WorkspaceCache(client).confirmDeleted(removed.chatIds),
  });
}

export function useCreateChat() {
  const client = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (chat: NewChat) => api.chats.create(chat),
    onSuccess: async (chat) => {
      await new WorkspaceCache(client).addChat(chat);
      router.push(`/chats/${chat.id}`);
    },
    onSettled: useInvalidate(queryKeys.chats),
  });
}

export function useUpdateChat() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: number; changes: ChatChanges }) =>
      api.chats.update(id, changes),
    onMutate: async ({ id, changes }) => {
      await client.cancelQueries({ queryKey: queryKeys.chats });
      client.setQueryData<ChatSummary[]>(queryKeys.chats, (chats) =>
        chats?.map((chat) => (chat.id === id ? { ...chat, ...changes } : chat)),
      );
    },
    onSettled: useInvalidate(queryKeys.chats),
  });
}
