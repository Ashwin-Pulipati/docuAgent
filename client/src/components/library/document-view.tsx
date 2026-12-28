"use client";

import { MessageSquarePlus, MessagesSquare, RotateCw } from "lucide-react";
import { useTitle } from "react-use";
import { ConversationList } from "@/components/chats/conversation-list";
import { PageHeader } from "@/components/shared/page-header";
import { NotFoundState } from "@/components/shared/not-found-state";
import { MessageState, PageSkeleton } from "@/components/shared/page-states";
import { WorkspacePage } from "@/components/shared/workspace-page";
import { Button } from "@/components/ui/button";
import { useLeavePage } from "@/hooks/use-leave-page";
import type { Document, DocumentStatus } from "@/lib/api";
import { isFailed, isReady } from "@/lib/domain/documents";
import type { Workspace } from "@/lib/domain/workspace";
import { formatBytes, formatDate, pluralize } from "@/lib/format";
import { DocumentMenu } from "./document-menu";
import { DocumentStatusBadge } from "./document-status-badge";
import { useLibraryActions } from "./use-library-actions";

const EMPTY_HINTS: Readonly<Record<DocumentStatus, string>> = {
  uploaded: "You can ask questions as soon as processing finishes.",
  processing: "You can ask questions as soon as processing finishes.",
  ingested: "Start a conversation to ask questions about this document.",
  failed: "This document couldn't be processed. Select Retry to process it again.",
};

type DocumentContentProps = Readonly<{
  workspace: Workspace;
  document: Document;
  onLeave: (href: string) => void;
}>;

function DocumentContent({ workspace, document, onLeave }: DocumentContentProps) {
  const actions = useLibraryActions(workspace);
  const chats = workspace.chatsForDocument(document.id);
  const folder = workspace.folder(document.folder_id);
  const parentHref = folder ? `/folders/${folder.id}` : "/";
  useTitle(`${document.name} · DocuAgent`);

  return (
    <>
      <PageHeader
        title={document.name}
        trail={[
          { label: "Library", href: "/" },
          ...(folder ? [{ label: folder.name, href: parentHref }] : []),
        ]}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <DocumentStatusBadge status={document.status} />
            <span>{formatBytes(document.size_bytes)}</span>
            {isReady(document) && (
              <span>{pluralize(document.ingested_chunks, "indexed passage")}</span>
            )}
            <span>Added {formatDate(document.created_at)}</span>
          </span>
        }
        actions={
          <>
            {isFailed(document) ? (
              <Button onClick={() => actions.retryDocument(document)}>
                <RotateCw aria-hidden="true" />
                Retry
              </Button>
            ) : (
              <Button
                disabled={!isReady(document)}
                onClick={() => actions.chatWithDocument(document)}
              >
                <MessageSquarePlus aria-hidden="true" />
                Ask this document
              </Button>
            )}
            <DocumentMenu
              document={document}
              actions={actions}
              onDelete={() => onLeave(parentHref)}
            />
          </>
        }
      />
      <section aria-labelledby="conversations-heading" className="grid gap-3">
        <h2 id="conversations-heading" className="text-lg font-semibold">
          Conversations
        </h2>
        {chats.length > 0 ? (
          <ConversationList
            workspace={workspace}
            chats={chats}
            label={`Conversations about ${document.name}`}
          />
        ) : (
          <MessageState
            Icon={MessagesSquare}
            title="No conversations yet"
            description={EMPTY_HINTS[document.status]}
          />
        )}
      </section>
    </>
  );
}

export function DocumentView({ documentId }: Readonly<{ documentId: string }>) {
  const { isLeaving, leaveTo } = useLeavePage();
  return (
    <WorkspacePage>
      {(workspace) => {
        const document = workspace.document(documentId);
        if (document) {
          return <DocumentContent workspace={workspace} document={document} onLeave={leaveTo} />;
        }
        return isLeaving ? <PageSkeleton /> : <NotFoundState subject="Document" />;
      }}
    </WorkspacePage>
  );
}
