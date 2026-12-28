import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FolderView } from "@/components/library/folder-view";
import { parseId } from "@/lib/route-params";

export const metadata: Metadata = { title: "Folder" };

export default async function FolderPage({ params }: PageProps<"/folders/[folderId]">) {
  const folderId = parseId((await params).folderId);
  if (folderId === null) notFound();
  return <FolderView key={folderId} folderId={folderId} />;
}
