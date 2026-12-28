"use client";

import { MessagesSquare, SearchX, Star } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { MessageState } from "@/components/shared/page-states";
import { SearchField } from "@/components/shared/search-field";
import { WorkspacePage } from "@/components/shared/workspace-page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { pluralize } from "@/lib/format";
import { ConversationList } from "./conversation-list";
import { NewChatButton } from "./new-chat-button";

function matches(workspace: Workspace, chat: ChatSummary, query: string): boolean {
  return (
    chat.title.toLowerCase().includes(query) ||
    workspace.sourceOf(chat).label.toLowerCase().includes(query)
  );
}

function Conversations({ workspace }: Readonly<{ workspace: Workspace }>) {
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim().toLowerCase());
  const found = search
    ? workspace.chats.filter((chat) => matches(workspace, chat, search))
    : workspace.chats;
  const starred = found.filter((chat) => chat.is_starred);

  const renderList = (
    chats: readonly ChatSummary[],
    label: string,
    Icon: typeof Star,
    hint: string,
  ) =>
    chats.length > 0 ? (
      <ConversationList
        workspace={workspace}
        chats={chats}
        label={label}
        showSource
        isExpanded={search !== ""}
      />
    ) : (
      <MessageState
        Icon={search ? SearchX : Icon}
        title={search ? "No matching conversations" : `No ${label.toLowerCase()} yet`}
        description={search ? "Try a different title or source name." : hint}
      />
    );

  return (
    <>
      <PageHeader
        title="Conversations"
        description={pluralize(workspace.chats.length, "conversation")}
        actions={<NewChatButton />}
      />
      <Tabs defaultValue="all" className="gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchField label="Search conversations" value={query} onChange={setQuery} />
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="starred">Starred</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="all">
          {renderList(
            found,
            "Conversations",
            MessagesSquare,
            "Start one from a document, a folder, or your entire library.",
          )}
        </TabsContent>
        <TabsContent value="starred">
          {renderList(
            starred,
            "Starred conversations",
            Star,
            "Star a conversation to keep it within reach.",
          )}
        </TabsContent>
      </Tabs>
    </>
  );
}

export function ConversationsView() {
  return <WorkspacePage>{(workspace) => <Conversations workspace={workspace} />}</WorkspacePage>;
}
