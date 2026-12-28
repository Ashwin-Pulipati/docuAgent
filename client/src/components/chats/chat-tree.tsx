import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ChatSummary } from "@/lib/api";
import type { Workspace } from "@/lib/domain/workspace";
import { BranchCollapsible } from "./branch-collapsible";

type ChatTreeProps = Readonly<{
  label: string;
  chats: readonly ChatSummary[];
  workspace: Workspace;
  currentId: number | null;
  Icon: LucideIcon;
  onNavigate?: () => void;
  isBranch?: boolean;
}>;

export function ChatTree({ label, isBranch = false, ...shared }: ChatTreeProps) {
  const { chats, workspace, currentId, Icon, onNavigate } = shared;

  return (
    <ul
      aria-label={label}
      className={cn("grid", isBranch ? "branch-tree [--branch-elbow:1.05rem]" : "gap-1")}
    >
      {chats.map((chat) => {
        const isCurrent = chat.id === currentId;
        const descendants = workspace.descendantsOf(chat.id);
        return (
          <li key={chat.id} className="min-w-0 py-0.5">
            <BranchCollapsible
              title={chat.title}
              count={descendants.length}
              isExpanded={isCurrent || descendants.some(({ id }) => id === currentId)}
              renderRow={(toggle) => (
                <div
                  className={cn(
                    "flex h-8 min-w-0 items-center gap-1 rounded-lg pr-1 transition-colors",
                    isCurrent
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                      : "hover:bg-sidebar-accent/60",
                  )}
                >
                  <Link
                    href={`/chats/${chat.id}`}
                    aria-current={isCurrent ? "page" : undefined}
                    title={chat.title}
                    onClick={onNavigate}
                    className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-sm"
                  >
                    {!isBranch && <Icon className="size-4 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{chat.title}</span>
                  </Link>
                  {toggle}
                </div>
              )}
            >
              <ChatTree
                {...shared}
                label={`Branches of ${chat.title}`}
                chats={workspace.branchesOf(chat.id)}
                isBranch
              />
            </BranchCollapsible>
          </li>
        );
      })}
    </ul>
  );
}
