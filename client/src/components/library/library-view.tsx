"use client";

import { FolderPlus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { WorkspacePage } from "@/components/shared/workspace-page";
import { Button } from "@/components/ui/button";
import { useUpload } from "@/hooks/use-upload";
import type { Workspace } from "@/lib/domain/workspace";
import { pluralize } from "@/lib/format";
import { DropZone } from "./drop-zone";
import { LibraryBrowser } from "./library-browser";
import { UploadMenu } from "./upload-menu";
import { useLibraryActions } from "./use-library-actions";

function LibraryContent({ workspace }: Readonly<{ workspace: Workspace }>) {
  const actions = useLibraryActions(workspace);
  const { upload, isUploading } = useUpload();
  const uploadMenu = <UploadMenu isUploading={isUploading} onSelect={upload} />;
  const hasContent = workspace.documents.length > 0 || workspace.folders.length > 0;

  return (
    <DropZone destination="your library" onFiles={upload}>
      <PageHeader
        title="Library"
        description={`${pluralize(workspace.documents.length, "document")} · ${pluralize(workspace.folders.length, "folder")}`}
        actions={
          <>
            <Button variant="outline" onClick={() => void actions.createFolder()}>
              <FolderPlus aria-hidden="true" />
              New folder
            </Button>
            {hasContent && uploadMenu}
          </>
        }
      />
      <LibraryBrowser
        workspace={workspace}
        actions={actions}
        folderId={null}
        uploadControl={uploadMenu}
      />
    </DropZone>
  );
}

export function LibraryView() {
  return <WorkspacePage>{(workspace) => <LibraryContent workspace={workspace} />}</WorkspacePage>;
}
