"use client";

import { FolderInput, MessageSquarePlus, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Document } from "@/lib/api";
import { isReady } from "@/lib/domain/documents";
import type { LibraryActions } from "./use-library-actions";

type DocumentMenuProps = Readonly<{
  document: Document;
  actions: LibraryActions;
  onDelete?: () => void;
}>;

export function DocumentMenu({ document, actions, onDelete }: DocumentMenuProps) {
  const move = async () => {
    const folderId = await actions.chooseDestination(document.folder_id);
    if (folderId !== undefined && folderId !== document.folder_id) {
      await actions.moveTo([document.doc_id], folderId);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${document.name}`}>
          <MoreVertical aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          disabled={!isReady(document)}
          onSelect={() => actions.chatWithDocument(document)}
        >
          <MessageSquarePlus aria-hidden="true" />
          New conversation
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void actions.renameDocument(document)}>
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void move()}>
          <FolderInput aria-hidden="true" />
          Move to folder
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => void actions.deleteDocument(document, onDelete)}
        >
          <Trash2 aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
