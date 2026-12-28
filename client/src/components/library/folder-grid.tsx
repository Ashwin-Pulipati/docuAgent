"use client";

import { cn } from "cn";
import { Folder as FolderIcon, LoaderCircle } from "lucide-react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useState, type DragEvent } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import type { Folder } from "@/lib/api";
import { isActive } from "@/lib/domain/documents";
import type { Workspace } from "@/lib/domain/workspace";
import { pluralize } from "@/lib/format";
import { documentDrag } from "./document-dnd";
import { FolderMenu } from "./folder-menu";
import type { LibraryActions } from "./use-library-actions";

type FolderCardProps = Readonly<{
  folder: Folder;
  workspace: Workspace;
  actions: LibraryActions;
  isSelected: boolean;
  onToggle: () => void;
}>;

function FolderCard({ folder, workspace, actions, isSelected, onToggle }: FolderCardProps) {
  const [isTarget, setIsTarget] = useState(false);
  const documents = workspace.documentsIn(folder.id);
  const isProcessing = documents.some(isActive);

  const handleDragOver = (event: DragEvent) => {
    if (!documentDrag.isCarrying(event)) return;
    event.preventDefault();
    setIsTarget(true);
  };

  const handleDrop = (event: DragEvent) => {
    if (!documentDrag.isCarrying(event)) return;
    event.preventDefault();
    setIsTarget(false);
    void actions.moveTo([documentDrag.read(event)], folder.id);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={() => setIsTarget(false)}
      onDrop={handleDrop}
      className={cn(
        "glass-tile relative flex h-full items-center gap-3 rounded-2xl p-3 transition-shadow hover:shadow-lg",
        (isTarget || isSelected) && "ring-ring ring-2",
      )}
    >
      <Checkbox
        checked={isSelected}
        onCheckedChange={onToggle}
        aria-label={`Select ${folder.name}`}
        className="z-10"
      />
      <span className="bg-pastel flex size-10 shrink-0 items-center justify-center rounded-xl">
        {isProcessing ? (
          <LoaderCircle className="text-sky size-5 motion-safe:animate-spin" aria-hidden="true" />
        ) : (
          <FolderIcon className="text-peach size-5" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={`/folders/${folder.id}`}
          className="block truncate rounded-sm font-semibold after:absolute after:inset-0 after:rounded-2xl"
        >
          {folder.name}
        </Link>
        <p className="text-muted-foreground text-xs">
          {pluralize(documents.length, "document")}
          {isProcessing && " · Processing"}
        </p>
      </div>
      <div className="relative z-10">
        <FolderMenu
          folder={folder}
          canChat={workspace.isFolderReady(folder.id)}
          actions={actions}
        />
      </div>
    </div>
  );
}

type FolderGridProps = Readonly<{
  folders: readonly Folder[];
  workspace: Workspace;
  actions: LibraryActions;
  isSelected: (id: number) => boolean;
  onToggle: (id: number) => void;
}>;

export function FolderGrid({ folders, workspace, actions, isSelected, onToggle }: FolderGridProps) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {folders.map((folder) => (
        <m.li
          key={folder.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <FolderCard
            folder={folder}
            workspace={workspace}
            actions={actions}
            isSelected={isSelected(folder.id)}
            onToggle={() => onToggle(folder.id)}
          />
        </m.li>
      ))}
    </ul>
  );
}
