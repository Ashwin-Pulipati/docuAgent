"use client";

import { MessageSquarePlus, MessagesSquare } from "lucide-react";
import { useTitle } from "react-use";
import { ConversationList } from "@/components/chats/conversation-list";
import { PageHeader } from "@/components/shared/page-header";
import { NotFoundState } from "@/components/shared/not-found-state";
import { MessageState, PageSkeleton } from "@/components/shared/page-states";
import { WorkspacePage } from "@/components/shared/workspace-page";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLeavePage } from "@/hooks/use-leave-page";
import { useUpload } from "@/hooks/use-upload";
import type { Folder } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { pluralize } from "@/lib/format";
import { DropZone } from "./drop-zone";
import { FolderMenu } from "./folder-menu";
import { LibraryBrowser } from "./library-browser";
import { UploadMenu } from "./upload-menu";
import { useLibraryActions } from "./use-library-actions";

type FolderContentProps = Readonly<{
  workspace: Workspace;
  folder: Folder;
  onLeave: (href: string) => void;
}>;

function FolderContent({ workspace, folder, onLeave }: FolderContentProps) {
  const actions = useLibraryActions(workspace);
  const { upload, isUploading } = useUpload(folder.id);
  const documents = workspace.documentsIn(folder.id);
  const chats = workspace.chatsForFolder(folder.id);
  const canChat = workspace.isFolderReady(folder.id);
  const uploadMenu = <UploadMenu isUploading={isUploading} onSelect={upload} />;
  useTitle(`${folder.name} · DocuAgent`);

  return (
    <DropZone destination={folder.name} onFiles={upload}>
      <PageHeader
        title={folder.name}
        trail={[{ label: "Library", href: "/" }]}
        description={`${pluralize(documents.length, "document")} · ${pluralize(chats.length, "folder conversation")}`}
        actions={
          <>
            <Button
              variant="outline"
              disabled={!canChat}
              onClick={() => actions.chatWithFolder(folder)}
            >
              <MessageSquarePlus aria-hidden="true" />
              Ask this folder
            </Button>
            {documents.length > 0 && uploadMenu}
            <FolderMenu
              folder={folder}
              canChat={canChat}
              actions={actions}
              onDelete={() => onLeave("/")}
            />
          </>
        }
      />
      <Tabs defaultValue="documents" className="min-w-0 gap-6">
        <TabsList>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="conversations">Conversations</TabsTrigger>
        </TabsList>
        <TabsContent value="documents" className="grid min-w-0 gap-6">
          <LibraryBrowser
            workspace={workspace}
            actions={actions}
            folderId={folder.id}
            uploadControl={uploadMenu}
          />
        </TabsContent>
        <TabsContent value="conversations">
          {chats.length > 0 ? (
            <ConversationList
              workspace={workspace}
              chats={chats}
              label={`Conversations about ${folder.name}`}
            />
          ) : (
            <MessageState
              Icon={MessagesSquare}
              title="No folder conversations yet"
              description="Ask a question across every document in this folder."
            />
          )}
        </TabsContent>
      </Tabs>
    </DropZone>
  );
}

export function FolderView({ folderId }: Readonly<{ folderId: number }>) {
  const { isLeaving, leaveTo } = useLeavePage();
  return (
    <WorkspacePage>
      {(workspace) => {
        const folder = workspace.folder(folderId);
        if (folder) {
          return <FolderContent workspace={workspace} folder={folder} onLeave={leaveTo} />;
        }
        return isLeaving ? <PageSkeleton /> : <NotFoundState subject="Folder" />;
      }}
    </WorkspacePage>
  );
}
