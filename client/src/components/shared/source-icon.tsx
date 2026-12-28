import { FileText, Folder, Library } from "lucide-react";
import type { ChatSource } from "@/lib/domain/workspace";

const ICONS = {
  document: { Icon: FileText, className: "text-orchid" },
  folder: { Icon: Folder, className: "text-peach" },
  library: { Icon: Library, className: "text-sky" },
} as const;

export function SourceIcon({ kind }: Readonly<{ kind: ChatSource["kind"] }>) {
  const { Icon, className } = ICONS[kind];
  return <Icon className={`size-4 shrink-0 ${className}`} aria-hidden="true" />;
}
