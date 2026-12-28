"use client";

import { FileText, RotateCw } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Document } from "@/lib/api";
import { isFailed } from "@/lib/domain/documents";
import type { Workspace } from "@/lib/domain/workspace";
import { formatBytes, formatDate, formatRelative } from "@/lib/format";
import { documentDrag } from "./document-dnd";
import { DocumentMenu } from "./document-menu";
import { DocumentStatusBadge } from "./document-status-badge";
import type { LibraryActions } from "./use-library-actions";

type DocumentTableProps = Readonly<{
  documents: readonly Document[];
  workspace: Workspace;
  actions: LibraryActions;
  showFolder: boolean;
  selection: Readonly<{
    selected: readonly string[];
    isAllSelected: boolean;
    isSelected: (id: string) => boolean;
    toggle: (id: string) => void;
    toggleAll: () => void;
  }>;
}>;

export function DocumentTable({
  documents,
  workspace,
  actions,
  showFolder,
  selection,
}: DocumentTableProps) {
  const headerState =
    selection.isAllSelected || (selection.selected.length > 0 ? "indeterminate" : false);

  return (
    <div className="glass overflow-hidden rounded-2xl">
      <Table className="table-fixed">
        <TableCaption className="sr-only">Documents</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-11 pl-4">
              <Checkbox
                checked={headerState}
                onCheckedChange={selection.toggleAll}
                aria-label="Select all documents"
              />
            </TableHead>
            <TableHead>Name</TableHead>
            <TableHead className="w-28 sm:w-44">Status</TableHead>
            <TableHead className="hidden w-24 md:table-cell">Size</TableHead>
            <TableHead className="hidden w-32 lg:table-cell">Added</TableHead>
            <TableHead className="hidden w-32 md:table-cell">Conversations</TableHead>
            <TableHead className="w-12">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((document) => {
            const isSelected = selection.isSelected(document.doc_id);
            const folder = showFolder ? workspace.folder(document.folder_id) : undefined;
            return (
              <TableRow
                key={document.doc_id}
                data-state={isSelected ? "selected" : undefined}
                draggable
                onDragStart={(event) => documentDrag.start(event, document.doc_id)}
              >
                <TableCell className="pl-4">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => selection.toggle(document.doc_id)}
                    aria-label={`Select ${document.name}`}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText
                      className="text-orchid hidden size-4 shrink-0 sm:block"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <Link
                        href={`/documents/${document.doc_id}`}
                        title={document.name}
                        className="block truncate rounded-sm font-semibold hover:underline"
                      >
                        {document.name}
                      </Link>
                      {folder && (
                        <span className="text-muted-foreground block truncate text-xs">
                          in {folder.name}
                        </span>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <DocumentStatusBadge status={document.status} />
                    {isFailed(document) && (
                      <Button
                        variant="outline"
                        size="xs"
                        aria-label={`Retry ${document.name}`}
                        onClick={() => actions.retryDocument(document)}
                      >
                        <RotateCw aria-hidden="true" />
                        Retry
                      </Button>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground hidden md:table-cell">
                  {formatBytes(document.size_bytes)}
                </TableCell>
                <TableCell className="text-muted-foreground hidden lg:table-cell">
                  <time dateTime={document.created_at} title={formatDate(document.created_at)}>
                    {formatRelative(document.created_at)}
                  </time>
                </TableCell>
                <TableCell className="text-muted-foreground hidden md:table-cell">
                  {workspace.chatsForDocument(document.id).length}
                </TableCell>
                <TableCell className="px-1">
                  <DocumentMenu document={document} actions={actions} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
