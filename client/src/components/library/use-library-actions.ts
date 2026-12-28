import { useDialogs } from "@/components/shared/dialogs-provider";
import {
  useCreateChat,
  useCreateFolder,
  useDeletion,
  useMoveDocuments,
  useRenameDocument,
  useRenameFolder,
  useRetryDocument,
} from "@/hooks/use-workspace-mutations";
import type { Document, Folder } from "@/lib/api";
import type { DeletionScope, Workspace } from "@/lib/domain/workspace";
import { pluralize } from "@/lib/format";

const ROOT_VALUE = "root";

type LibrarySelection = Pick<DeletionScope, "folderIds" | "documentIds">;

export function useLibraryActions(workspace: Workspace) {
  const { confirm, promptName, choose } = useDialogs();
  const { mutate: createFolder } = useCreateFolder();
  const { mutate: renameFolder } = useRenameFolder();
  const { mutate: renameDocument } = useRenameDocument();
  const { mutate: retryDocument } = useRetryDocument();
  const { mutateAsync: moveDocuments } = useMoveDocuments();
  const { mutateAsync: deleteItems } = useDeletion();
  const { mutate: createChat } = useCreateChat();

  const describeDeletion = (removed: DeletionScope, { documentIds }: LibrarySelection): string => {
    const folderDocuments = removed.documentIds.length - documentIds.length;
    const chats = removed.chatIds.length;
    const affected = [
      folderDocuments > 0 && `${pluralize(folderDocuments, "document")} inside`,
      chats > 0 && pluralize(chats, "conversation"),
    ].filter(Boolean);
    return affected.length > 0
      ? `This also permanently deletes ${affected.join(" and ")}. This can't be undone.`
      : "This can't be undone.";
  };

  const remove = async (
    selection: LibrarySelection,
    title: string,
    onConfirmed?: () => void,
  ): Promise<boolean> => {
    const requested = { ...selection, chatIds: [] };
    const removed = workspace.deletionOf(requested);
    const confirmed = await confirm({
      title,
      description: describeDeletion(removed, selection),
      actionLabel: "Delete",
    });
    if (!confirmed) return false;
    onConfirmed?.();
    const count = selection.folderIds.length + selection.documentIds.length;
    return deleteItems({ requested, removed, label: pluralize(count, "item") }).then(
      () => true,
      () => false,
    );
  };

  return {
    createFolder: async () => {
      const name = await promptName({
        title: "New folder",
        description: "Group related documents so you can ask about them together.",
        label: "Folder name",
        actionLabel: "Create folder",
      });
      if (name !== null) createFolder(name);
    },
    renameFolder: async (folder: Folder) => {
      const name = await promptName({
        title: "Rename folder",
        description: "Documents and conversations inside stay as they are.",
        label: "Folder name",
        initialValue: folder.name,
        actionLabel: "Save",
      });
      if (name !== null) renameFolder({ id: folder.id, name });
    },
    renameDocument: async (document: Document) => {
      const name = await promptName({
        title: "Rename document",
        description: "The .pdf extension is kept automatically.",
        label: "Document name",
        initialValue: document.name,
        suffix: ".pdf",
        maxLength: 255,
        actionLabel: "Save",
      });
      if (name !== null) renameDocument({ id: document.doc_id, name });
    },
    retryDocument: (document: Document) => retryDocument(document.doc_id),
    moveTo: (ids: readonly string[], folderId: number | null) =>
      moveDocuments({ ids, folderId }).then(
        () => true,
        () => false,
      ),
    chooseDestination: async (currentFolderId: number | null) => {
      const choice = await choose({
        title: "Move to folder",
        description: "Conversations move together with their documents.",
        label: "Destination",
        actionLabel: "Move",
        initialValue: currentFolderId === null ? ROOT_VALUE : String(currentFolderId),
        groups: [
          { label: "Library", options: [{ value: ROOT_VALUE, label: "No folder" }] },
          {
            label: "Folders",
            options: workspace.folders.map((folder) => ({
              value: String(folder.id),
              label: folder.name,
            })),
          },
        ],
      });
      if (choice === null) return undefined;
      return choice === ROOT_VALUE ? null : Number(choice);
    },
    deleteFolder: (folder: Folder, onConfirmed?: () => void) =>
      remove({ folderIds: [folder.id], documentIds: [] }, `Delete “${folder.name}”?`, onConfirmed),
    deleteDocument: (document: Document, onConfirmed?: () => void) =>
      remove(
        { folderIds: [], documentIds: [document.doc_id] },
        `Delete “${document.name}”?`,
        onConfirmed,
      ),
    deleteSelection: (selection: LibrarySelection) =>
      remove(
        selection,
        `Delete ${pluralize(selection.folderIds.length + selection.documentIds.length, "item")}?`,
      ),
    chatWithDocument: (document: Document) =>
      createChat({ document_id: document.id, folder_id: document.folder_id }),
    chatWithFolder: (folder: Folder) => createChat({ folder_id: folder.id }),
  };
}

export type LibraryActions = ReturnType<typeof useLibraryActions>;
