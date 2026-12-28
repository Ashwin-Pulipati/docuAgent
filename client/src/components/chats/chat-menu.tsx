"use client";

import { MoreVertical, Pencil, Split, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ChatSummary } from "@/lib/api";
import type { ChatActions } from "./use-chat-actions";

type ChatMenuProps = Readonly<{
  chat: ChatSummary;
  actions: ChatActions;
  onDelete?: () => void;
}>;

export function ChatMenu({ chat, actions, onDelete }: ChatMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${chat.title}`}>
          <MoreVertical aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => actions.branch(chat)}>
          <Split aria-hidden="true" />
          Branch
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void actions.rename(chat)}>
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => void actions.remove([chat], onDelete)}
        >
          <Trash2 aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
