import type { Metadata } from "next";
import { DocumentView } from "@/components/library/document-view";

export const metadata: Metadata = { title: "Document" };

export default async function DocumentPage({ params }: PageProps<"/documents/[documentId]">) {
  const { documentId } = await params;
  return <DocumentView key={documentId} documentId={documentId} />;
}
