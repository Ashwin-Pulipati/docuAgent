import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api } from "@/lib/api";
import { isActive } from "@/lib/domain/documents";
import { Workspace } from "@/lib/domain/workspace";
import { queryKeys } from "./query-keys";

const PROCESSING_POLL_MS = 2000;

export function useCapabilities() {
  return useQuery({
    queryKey: queryKeys.capabilities,
    queryFn: ({ signal }) => api.system.capabilities(signal),
    staleTime: Infinity,
  });
}

export function useDocuments() {
  return useQuery({
    queryKey: queryKeys.documents,
    queryFn: ({ signal }) => api.documents.list(signal),
    refetchInterval: ({ state }) => (state.data?.some(isActive) ? PROCESSING_POLL_MS : false),
  });
}

export function useWorkspace() {
  const documents = useDocuments();
  const folders = useQuery({
    queryKey: queryKeys.folders,
    queryFn: ({ signal }) => api.folders.list(signal),
  });
  const chats = useQuery({
    queryKey: queryKeys.chats,
    queryFn: ({ signal }) => api.chats.list(signal),
  });

  const workspace = useMemo(
    () =>
      documents.data && folders.data && chats.data
        ? new Workspace(documents.data, folders.data, chats.data)
        : null,
    [documents.data, folders.data, chats.data],
  );

  return {
    workspace,
    error: documents.error ?? folders.error ?? chats.error,
    retry: () => {
      for (const query of [documents, folders, chats]) void query.refetch();
    },
  };
}
