import { cn } from "cn";
import { BadgeCheck, ImageIcon, Quote, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Citation } from "@/lib/api";

type CheckStyle = Readonly<{ Icon: LucideIcon; label: string; explanation: string }>;

const CHECKS: Readonly<Record<NonNullable<Citation["verification"]>, CheckStyle>> = {
  verified: {
    Icon: BadgeCheck,
    label: "Verified quote",
    explanation: "These exact words appear on this page.",
  },
  image: {
    Icon: ImageIcon,
    label: "From an image",
    explanation: "This comes from an AI description of an image on this page, not its text.",
  },
  unverified: {
    Icon: TriangleAlert,
    label: "Unverified quote",
    explanation:
      "These exact words aren't in the passages used for this answer. Check the source yourself.",
  },
};

const UNCHECKED: CheckStyle = {
  Icon: Quote,
  label: "Quote",
  explanation: "This answer was written before quotes were checked.",
};

function CitationChip({ citation }: Readonly<{ citation: Citation }>) {
  const { source, quote, page_number: page, verification } = citation;
  const { Icon, label, explanation } = verification ? CHECKS[verification] : UNCHECKED;
  const isUnverified = verification === "unverified";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant={isUnverified ? "destructive" : "secondary"}
          size="xs"
          className="h-7 max-w-full rounded-full"
        >
          <Icon aria-hidden="true" />
          <span className="sr-only">{label}:</span>
          <span className="max-w-44 truncate">{source}</span>
          {page != null && <span className="shrink-0">p. {page}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 max-w-[calc(100vw-2rem)]">
        <PopoverHeader>
          <PopoverTitle className="wrap-anywhere">{source}</PopoverTitle>
          <PopoverDescription>
            {page == null ? "Page not available" : `Page ${page}`}
          </PopoverDescription>
        </PopoverHeader>
        <blockquote className="border-orchid mt-3 border-l-2 pl-3 text-sm">
          {quote || "No quote was provided for this citation."}
        </blockquote>
        <p
          className={cn(
            "mt-3 flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs",
            isUnverified
              ? "bg-destructive-soft text-destructive-soft-foreground"
              : "bg-secondary/60",
          )}
        >
          <Icon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>{label}.</strong> {explanation}
          </span>
        </p>
      </PopoverContent>
    </Popover>
  );
}

export function CitationList({ citations }: Readonly<{ citations: readonly Citation[] }>) {
  const unverified = citations.filter(({ verification }) => verification === "unverified").length;

  return (
    <div className="mt-3 grid gap-2 border-t pt-3">
      <ul aria-label="Citations" className="flex flex-wrap gap-1.5">
        {citations.map((citation, index) => (
          <li key={`${citation.chunk_id}-${index}`} className="max-w-full min-w-0">
            <CitationChip citation={citation} />
          </li>
        ))}
      </ul>
      {unverified > 0 && (
        <p className="text-muted-foreground text-xs">
          {unverified} of {citations.length} quotes couldn&apos;t be verified.
        </p>
      )}
    </div>
  );
}
