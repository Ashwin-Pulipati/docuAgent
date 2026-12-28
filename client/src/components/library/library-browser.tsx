"use client";

import { FileText, FolderInput, SearchX, Trash2 } from "lucide-react";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { MessageState } from "@/components/shared/page-states";
import { SearchField } from "@/components/shared/search-field";
import { SelectionBar } from "@/components/shared/selection-bar";
import { Button } from "@/components/ui/button";
import { useSelection } from "@/hooks/use-selection";
import { useCapabilities } from "@/hooks/use-workspace";
import type { Workspace } from "@/lib/domain/workspace";
import { DocumentTable } from "./document-table";
import { FolderGrid } from "./folder-grid";
import type { LibraryActions } from "./use-library-actions";

type LibraryBrowserProps = Readonly<{
  workspace: Workspace;
  actions: LibraryActions;
  folderId: number | null;
  uploadControl: ReactNode;
}>;

function useLibraryItems(workspace: Workspace, folderId: number | null, search: string) {
  return useMemo(() => {
    if (search) {
      const matches = ({ name }: { name: string }) => name.toLowerCase().includes(search);
      return {
        folders: folderId === null ? workspace.folders.filter(matches) : [],
        documents: (folderId === null
          ? workspace.documents
          : workspace.documentsIn(folderId)
        ).filter(matches),
      };
    }
    return {
      folders: folderId === null ? workspace.folders : [],
      documents: workspace.documentsIn(folderId),
    };
  }, [workspace, folderId, search]);
}

function UploadHint() {
  const { data } = useCapabilities();
  if (!data) return "Upload PDFs to start asking questions about them.";
  return `Upload PDFs up to ${data.max_upload_mb} MB each, or drop them anywhere on this page.${
    data.malware_scanning ? " Every file is scanned for malware first." : ""
  }`;
}

export function LibraryBrowser({
  workspace,
  actions,
  folderId,
  uploadControl,
}: LibraryBrowserProps) {
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim().toLowerCase());
  const { folders, documents } = useLibraryItems(workspace, folderId, search);

  const documentIds = useMemo(() => documents.map(({ doc_id }) => doc_id), [documents]);
  const folderIds = useMemo(() => folders.map(({ id }) => id), [folders]);
  const documentSelection = useSelection(documentIds);
  const folderSelection = useSelection(folderIds);
  const selectedCount = documentSelection.selected.length + folderSelection.selected.length;

  const clearSelection = () => {
    documentSelection.clear();
    folderSelection.clear();
  };

  const moveSelected = async () => {
    const destination = await actions.chooseDestination(folderId);
    if (destination === undefined) return;
    if (await actions.moveTo(documentSelection.selected, destination)) clearSelection();
  };

  const deleteSelected = async () => {
    const isDeleted = await actions.deleteSelection({
      folderIds: folderSelection.selected,
      documentIds: documentSelection.selected,
    });
    if (isDeleted) clearSelection();
  };

  const isEmpty = folders.length === 0 && documents.length === 0;

  return (
    <>
      <SearchField
        label={folderId === null ? "Search all documents and folders" : "Search this folder"}
        value={query}
        onChange={setQuery}
      />

      {folders.length > 0 && (
        <section aria-labelledby="folders-heading" className="grid gap-3">
          <h2 id="folders-heading" className="text-lg font-semibold">
            Folders
          </h2>
          <FolderGrid
            folders={folders}
            workspace={workspace}
            actions={actions}
            isSelected={folderSelection.isSelected}
            onToggle={folderSelection.toggle}
          />
        </section>
      )}

      {documents.length > 0 && (
        <section aria-labelledby="documents-heading" className="grid min-w-0 gap-3">
          <h2 id="documents-heading" className="text-lg font-semibold">
            Documents
          </h2>
          <DocumentTable
            documents={documents}
            workspace={workspace}
            actions={actions}
            showFolder={folderId === null && search !== ""}
            selection={documentSelection}
          />
        </section>
      )}

      {isEmpty && search && (
        <MessageState
          Icon={SearchX}
          title="No matches"
          description={`Nothing here matches “${query.trim()}”.`}
        />
      )}

      {isEmpty && !search && (
        <MessageState
          Icon={FileText}
          title={folderId === null ? "Your library is empty" : "This folder is empty"}
          description={<UploadHint />}
        >
          {uploadControl}
        </MessageState>
      )}

      <SelectionBar count={selectedCount} onClear={clearSelection}>
        {folderSelection.selected.length === 0 && (
          <Button variant="outline" size="sm" onClick={() => void moveSelected()}>
            <FolderInput aria-hidden="true" />
            Move
          </Button>
        )}
        <Button variant="destructive" size="sm" onClick={() => void deleteSelected()}>
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </SelectionBar>
    </>
  );
}
