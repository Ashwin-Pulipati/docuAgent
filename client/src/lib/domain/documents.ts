import type { Document, DocumentStatus } from "@/lib/api";

export const isReady = (document: Document): boolean => document.status === "ingested";

export const isFailed = (document: Document): boolean => document.status === "failed";

export const isActive = (document: Document): boolean =>
  document.status === "uploaded" || document.status === "processing";

export const STATUS_LABELS: Readonly<Record<DocumentStatus, string>> = {
  uploaded: "Queued",
  processing: "Processing",
  ingested: "Ready",
  failed: "Failed",
};
