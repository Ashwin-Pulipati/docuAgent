"use client";

import { FileUp } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { useFileDrop } from "@/hooks/use-file-drop";

type DropZoneProps = Readonly<{
  destination: string;
  onFiles: (files: readonly File[]) => void;
  children: ReactNode;
}>;

export function DropZone({ destination, onFiles, children }: DropZoneProps) {
  const { isOver, handlers } = useFileDrop(onFiles);

  return (
    <div className="grid min-h-[70dvh] min-w-0 content-start gap-6" {...handlers}>
      {children}
      <AnimatePresence>
        {isOver && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="glass-strong border-ring pointer-events-none fixed inset-4 z-40 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed"
          >
            <FileUp className="text-orchid size-10" aria-hidden="true" />
            <p className="text-lg font-semibold">Drop PDFs to add them to {destination}</p>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
