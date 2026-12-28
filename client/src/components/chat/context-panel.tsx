import { MessageSquare, Split } from "lucide-react";
import Link from "next/link";
import { ChatTree } from "@/components/chats/chat-tree";
import { SourceIcon } from "@/components/shared/source-icon";
import { Button } from "@/components/ui/button";
import type { ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";

const MAX_RELATED = 6;

type ContextPanelProps = Readonly<{
  chat: ChatSummary;
  workspace: Workspace;
  onBranch: () => void;
}>;

export function ContextPanel({ chat, workspace, onBranch }: ContextPanelProps) {
  const source = workspace.sourceOf(chat);
  const root = workspace.rootOf(chat);
  const related = workspace.relatedTo(chat).slice(0, MAX_RELATED);

  return (
    <div className="grid content-start gap-5">
      <section className="grid gap-2">
        <h3 className="text-muted-foreground text-sm font-semibold">Source</h3>
        <Link
          href={source.href}
          className="bg-pastel flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold hover:underline"
        >
          <SourceIcon kind={source.kind} />
          <span className="min-w-0 wrap-anywhere">{source.label}</span>
        </Link>
      </section>
      <Button variant="outline" size="sm" onClick={onBranch}>
        <Split aria-hidden="true" />
        Branch conversation
      </Button>
      {workspace.branchesOf(root.id).length > 0 && (
        <section className="grid gap-2">
          <h3 className="text-muted-foreground text-sm font-semibold">This conversation</h3>
          <ChatTree
            label="This conversation and its branches"
            chats={[root]}
            workspace={workspace}
            currentId={chat.id}
            Icon={MessageSquare}
          />
        </section>
      )}
      {related.length > 0 && (
        <section className="grid gap-2">
          <h3 className="text-muted-foreground text-sm font-semibold">Other conversations here</h3>
          <ChatTree
            label="Other conversations here"
            chats={related}
            workspace={workspace}
            currentId={chat.id}
            Icon={MessageSquare}
          />
        </section>
      )}
    </div>
  );
}
