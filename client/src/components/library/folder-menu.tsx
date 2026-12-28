"use client";

import { MessageSquarePlus, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Folder } from "@/lib/api";
import type { LibraryActions } from "./use-library-actions";

type FolderMenuProps = Readonly<{
  folder: Folder;
  canChat: boolean;
  actions: LibraryActions;
  onDelete?: () => void;
}>;

export function FolderMenu({ folder, canChat, actions, onDelete }: FolderMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${folder.name}`}>
          <MoreVertical aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={!canChat} onSelect={() => actions.chatWithFolder(folder)}>
          <MessageSquarePlus aria-hidden="true" />
          New conversation
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void actions.renameFolder(folder)}>
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => void actions.deleteFolder(folder, onDelete)}
        >
          <Trash2 aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
