"use client";

import { FileUp, MessagesSquare, Quote, Split, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const STEPS: readonly Readonly<{ title: string; description: string; Icon: LucideIcon }>[] = [
  {
    title: "Build your library",
    description:
      "Upload PDFs or a whole folder from the Library page, or drop files anywhere on it. Group related documents into folders.",
    Icon: FileUp,
  },
  {
    title: "Choose what to ask",
    description:
      "Start a conversation with one document, a folder, or your entire library. Answers only use the source you pick.",
    Icon: MessagesSquare,
  },
  {
    title: "Check the evidence",
    description:
      "Every quote is checked against the document. Select a citation to read it, and look out for any marked as unverified.",
    Icon: Quote,
  },
  {
    title: "Explore side topics",
    description:
      "Branch a conversation to follow another line of questioning. Branches remember what was said before them and stay grouped under the original.",
    Icon: Split,
  },
];

export function HowToUseDialog({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>How to use DocuAgent</DialogTitle>
          <DialogDescription>From upload to cited answer in four steps.</DialogDescription>
        </DialogHeader>
        <ol className="grid gap-5">
          {STEPS.map(({ title, description, Icon }) => (
            <li key={title} className="flex gap-4">
              <span className="bg-pastel flex size-10 shrink-0 items-center justify-center rounded-xl">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="grid gap-1">
                <h3 className="font-semibold">{title}</h3>
                <p className="text-muted-foreground text-sm">{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
