"use client";

import { ChevronDown, Split } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { pluralize } from "@/lib/format";

type BranchCollapsibleProps = Readonly<{
  title: string;
  count: number;
  isExpanded: boolean;
  renderRow: (toggle: ReactNode) => ReactNode;
  children: ReactNode;
}>;

export function BranchCollapsible({
  title,
  count,
  isExpanded,
  renderRow,
  children,
}: BranchCollapsibleProps) {
  const [choice, setChoice] = useState<boolean | null>(null);
  if (count === 0) return renderRow(null);

  const toggle = (
    <CollapsibleTrigger asChild>
      <Button
        variant="secondary"
        size="xs"
        className="group/branches h-6 shrink-0 rounded-full px-2"
        aria-label={`${pluralize(count, "branch", "branches")} of ${title}`}
      >
        <Split aria-hidden="true" />
        {count}
        <ChevronDown
          aria-hidden="true"
          className="transition-transform group-data-[state=open]/branches:rotate-180"
        />
      </Button>
    </CollapsibleTrigger>
  );

  return (
    <Collapsible open={choice ?? isExpanded} onOpenChange={setChoice}>
      {renderRow(toggle)}
      <CollapsibleContent className="data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down overflow-hidden">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
