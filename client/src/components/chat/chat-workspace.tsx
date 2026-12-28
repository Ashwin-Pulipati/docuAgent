"use client";

import { PanelRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useTitle } from "react-use";
import { ChatMenu } from "@/components/chats/chat-menu";
import { StarButton } from "@/components/chats/star-button";
import { useChatActions } from "@/components/chats/use-chat-actions";
import { NotFoundState } from "@/components/shared/not-found-state";
import { ErrorState, PageContainer, PageSkeleton } from "@/components/shared/page-states";
import { SourceIcon } from "@/components/shared/source-icon";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useConversation } from "@/hooks/use-conversation";
import { useLeavePage } from "@/hooks/use-leave-page";
import { useWorkspace } from "@/hooks/use-workspace";
import { ApiError, type ChatMessage, type ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { Composer } from "./composer";
import { ContextPanel } from "./context-panel";
import { MessageList } from "./message-list";

type ConversationProps = Readonly<{
  chat: ChatSummary;
  workspace: Workspace;
  messages: readonly ChatMessage[];
  controls: ReturnType<typeof useConversation>;
  onDelete: () => void;
}>;

function Conversation({ chat, workspace, messages, controls, onDelete }: ConversationProps) {
  const actions = useChatActions(workspace);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const source = workspace.sourceOf(chat);
  const { ask, stop, react, isGenerating, isUnanswered } = controls;
  useTitle(`${chat.title} · DocuAgent`);

  const branch = () => actions.branch(chat);
  const startEditing = useCallback((message: ChatMessage) => setEditing(message), []);

  const submit = (question: string) => {
    ask({ question, replaceMessageId: editing?.id });
    setEditing(null);
  };

  const retry = () => {
    const last = messages.at(-1);
    if (last) ask({ question: last.content, replaceMessageId: last.id });
  };

  return (
    <div className="flex h-full gap-4 md:px-4 md:pb-3">
      <section aria-labelledby="chat-title" className="flex min-w-0 flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-3xl items-center gap-1 px-4 pb-2">
          <div className="min-w-0 flex-1">
            <h1 id="chat-title" className="truncate text-lg font-bold" title={chat.title}>
              {chat.title}
            </h1>
            <Link
              href={source.href}
              className="text-muted-foreground flex w-fit max-w-full items-center gap-1.5 rounded-sm text-sm hover:underline"
            >
              <SourceIcon kind={source.kind} />
              <span className="truncate">{source.label}</span>
            </Link>
          </div>
          <StarButton chat={chat} onToggle={actions.toggleStar} />
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="xl:hidden"
                aria-label="Conversation details"
              >
                <PanelRight aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Conversation details</SheetTitle>
                <SheetDescription>Source, branches and related conversations.</SheetDescription>
              </SheetHeader>
              <div className="overflow-y-auto px-4 pb-6">
                <ContextPanel chat={chat} workspace={workspace} onBranch={branch} />
              </div>
            </SheetContent>
          </Sheet>
          <ChatMenu chat={chat} actions={actions} onDelete={onDelete} />
        </div>
        <MessageList
          messages={messages}
          sourceLabel={source.label}
          canAsk={source.ready}
          isGenerating={isGenerating}
          isUnanswered={isUnanswered}
          onAsk={(question) => ask({ question })}
          onRetry={retry}
          onEdit={startEditing}
          onReact={react}
        />
        <div className="mx-auto w-full max-w-3xl px-4 pt-2 pb-3 md:pb-0">
          <Composer
            key={editing?.id ?? "new"}
            chatId={chat.id}
            sourceLabel={source.label}
            isSourceReady={source.ready}
            isGenerating={isGenerating}
            editing={editing}
            onCancelEdit={() => setEditing(null)}
            onSubmit={submit}
            onStop={stop}
          />
        </div>
      </section>
      <aside
        aria-label="Conversation details"
        className="glass hidden w-72 shrink-0 overflow-y-auto rounded-2xl p-4 xl:block"
      >
        <ContextPanel chat={chat} workspace={workspace} onBranch={branch} />
      </aside>
    </div>
  );
}

export function ChatWorkspace({ chatId }: Readonly<{ chatId: number }>) {
  const { workspace, error: workspaceError, retry } = useWorkspace();
  const controls = useConversation(chatId);
  const { isLeaving, leaveTo } = useLeavePage();
  const { data: thread, error: threadError, refetch } = controls.thread;
  const chat = workspace?.chat(chatId);
  const isMissing =
    (workspace && !chat) || (threadError instanceof ApiError && threadError.isNotFound);

  if (workspace && chat && thread && !isMissing) {
    return (
      <Conversation
        chat={chat}
        workspace={workspace}
        messages={thread.messages}
        controls={controls}
        onDelete={() => leaveTo("/chats")}
      />
    );
  }

  const error = threadError ?? workspaceError;
  const retryAll = () => {
    retry();
    void refetch();
  };

  return (
    <PageContainer>
      {isLeaving && <PageSkeleton />}
      {!isLeaving && isMissing && <NotFoundState subject="Conversation" />}
      {!isLeaving && !isMissing && error && <ErrorState error={error} onRetry={retryAll} />}
      {!isLeaving && !isMissing && !error && <PageSkeleton />}
    </PageContainer>
  );
}
