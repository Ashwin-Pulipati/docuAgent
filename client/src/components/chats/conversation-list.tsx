"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { SelectionBar } from "@/components/shared/selection-bar";
import { SourceIcon } from "@/components/shared/source-icon";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useBranchSelection } from "@/hooks/use-branch-selection";
import type { ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { formatDate, formatRelative } from "@/lib/format";
import { BranchCollapsible } from "./branch-collapsible";
import { ChatMenu } from "./chat-menu";
import { StarButton } from "./star-button";
import { useChatActions, type ChatActions } from "./use-chat-actions";

type ConversationListProps = Readonly<{
  workspace: Workspace;
  chats: readonly ChatSummary[];
  label: string;
  showSource?: boolean;
  isExpanded?: boolean;
}>;

type RowsProps = Readonly<{
  chats: readonly ChatSummary[];
  visible: ReadonlySet<number>;
  workspace: Workspace;
  actions: ChatActions;
  selection: ReturnType<typeof useBranchSelection>;
  showSource: boolean;
  isExpanded: boolean;
}>;

function ConversationRows({ chats, ...shared }: RowsProps) {
  const { visible, workspace, actions, selection, showSource, isExpanded } = shared;

  return chats.map((chat) => {
    const source = workspace.sourceOf(chat);
    const parent = workspace.parentOf(chat);
    const branches = workspace.branchesOf(chat.id).filter(({ id }) => visible.has(id));
    return (
      <li key={chat.id}>
        <BranchCollapsible
          title={chat.title}
          count={workspace.descendantsOf(chat.id).filter(({ id }) => visible.has(id)).length}
          isExpanded={isExpanded}
          renderRow={(toggle) => (
            <div className="hover:bg-accent/40 flex min-h-15 items-center gap-3 rounded-xl px-3 py-2 transition-colors sm:px-4">
              <Checkbox
                checked={selection.stateOf(chat)}
                onCheckedChange={() => selection.toggle(chat)}
                aria-label={`Select ${chat.title}`}
              />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Link
                    href={`/chats/${chat.id}`}
                    className="truncate rounded-sm font-semibold hover:underline"
                  >
                    {chat.title}
                  </Link>
                  {toggle}
                </div>
                <div className="text-muted-foreground flex min-w-0 items-center gap-2 text-xs">
                  {showSource && !parent && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <SourceIcon kind={source.kind} />
                      <span className="truncate">{source.label}</span>
                    </span>
                  )}
                  {parent && !visible.has(parent.id) && (
                    <span className="truncate">Branch of {parent.title}</span>
                  )}
                  <time
                    dateTime={chat.updated_at}
                    title={formatDate(chat.updated_at)}
                    className="shrink-0"
                  >
                    {formatRelative(chat.updated_at)}
                  </time>
                </div>
              </div>
              <StarButton chat={chat} onToggle={actions.toggleStar} />
              <ChatMenu chat={chat} actions={actions} />
            </div>
          )}
        >
          <ul
            aria-label={`Branches of ${chat.title}`}
            className="branch-tree ml-4 pb-1 [--branch-elbow:1.9rem] sm:ml-5"
          >
            <ConversationRows {...shared} chats={branches} />
          </ul>
        </BranchCollapsible>
      </li>
    );
  });
}

export function ConversationList({
  workspace,
  chats,
  label,
  showSource = false,
  isExpanded = false,
}: ConversationListProps) {
  const actions = useChatActions(workspace);
  const visible = useMemo(() => new Set(chats.map((chat) => chat.id)), [chats]);
  const selection = useBranchSelection(workspace, chats);
  const roots = chats.filter(({ parent_id }) => parent_id === null || !visible.has(parent_id));

  const deleteSelected = async () => {
    const ids = new Set(selection.selected);
    if (await actions.remove(workspace.chats.filter(({ id }) => ids.has(id)))) selection.clear();
  };

  return (
    <>
      <ul aria-label={label} className="glass divide-y rounded-2xl p-1.5">
        <ConversationRows
          key={String(isExpanded)}
          chats={roots}
          visible={visible}
          workspace={workspace}
          actions={actions}
          selection={selection}
          showSource={showSource}
          isExpanded={isExpanded}
        />
      </ul>
      <SelectionBar count={selection.selected.length} onClear={selection.clear}>
        <Button variant="destructive" size="sm" onClick={() => void deleteSelected()}>
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </SelectionBar>
    </>
  );
}
