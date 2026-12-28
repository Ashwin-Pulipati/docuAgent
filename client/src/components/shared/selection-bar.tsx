"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

type SelectionBarProps = Readonly<{
  count: number;
  onClear: () => void;
  children: ReactNode;
}>;

export function SelectionBar({ count, onClear, children }: SelectionBarProps) {
  return (
    <>
      <span role="status" className="sr-only">
        {count > 0 ? `${count} selected` : ""}
      </span>
      <AnimatePresence>
        {count > 0 && (
          <m.div
            role="toolbar"
            aria-label="Selection actions"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.18 }}
            className="glass-strong fixed inset-x-4 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-2 rounded-2xl p-2 pl-4"
          >
            <span className="text-sm font-semibold">{count} selected</span>
            {children}
            <Button variant="ghost" size="sm" onClick={onClear}>
              Clear
            </Button>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
