import type { DragEvent } from "react";

const DOCUMENT_MIME = "application/x-docuagent-document";

export const documentDrag = {
  start: (event: DragEvent, docId: string) => {
    event.dataTransfer.setData(DOCUMENT_MIME, docId);
    event.dataTransfer.effectAllowed = "move";
  },
  isCarrying: (event: DragEvent) => event.dataTransfer.types.includes(DOCUMENT_MIME),
  read: (event: DragEvent) => event.dataTransfer.getData(DOCUMENT_MIME),
};
