import { CircleCheck, CircleX, Clock, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DocumentStatus } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/domain/documents";

const STATUS_STYLES = {
  uploaded: { Icon: Clock, className: "bg-pastel-blue text-primary-foreground" },
  processing: {
    Icon: LoaderCircle,
    className: "bg-pastel-blue text-primary-foreground [&>svg]:motion-safe:animate-spin",
  },
  ingested: { Icon: CircleCheck, className: "bg-pastel-green text-primary-foreground" },
  failed: { Icon: CircleX, className: "bg-destructive-soft text-destructive-soft-foreground" },
} as const;

export function DocumentStatusBadge({ status }: Readonly<{ status: DocumentStatus }>) {
  const { Icon, className } = STATUS_STYLES[status];
  return (
    <Badge variant="outline" className={className}>
      <Icon aria-hidden="true" />
      {STATUS_LABELS[status]}
    </Badge>
  );
}
