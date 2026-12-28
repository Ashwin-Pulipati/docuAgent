"use client";

import { ArrowDown, RotateCw } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { useEffect, useRef, type RefObject } from "react";
import { useIntersection, useMeasure } from "react-use";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/lib/api";
import { MessageItem } from "./message-item";

const STARTER_QUESTIONS = [
  "Summarize the key points",
  "List the important dates and figures",
  "What are the main conclusions?",
] as const;

const BOTTOM_OBSERVER = { rootMargin: "0px 0px 80px 0px", threshold: 0 };

type MessageListProps = Readonly<{
  messages: readonly ChatMessage[];
  sourceLabel: string;
  canAsk: boolean;
  isGenerating: boolean;
  isUnanswered: boolean;
  onAsk: (question: string) => void;
  onRetry: () => void;
  onEdit: (message: ChatMessage) => void;
  onReact: (messageId: number, emoji: string) => void;
}>;

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-3">
      <Image src="/ai.png" alt="" width={36} height={36} className="hidden size-9 sm:block" />
      <div className="glass-tile flex items-center gap-2 rounded-2xl rounded-tl-sm px-4 py-3 text-sm">
        <span>Reading your documents</span>
        <span className="flex gap-1" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <m.span
              key={index}
              className="bg-orchid size-1.5 rounded-full"
              animate={{ opacity: [0.25, 1, 0.25] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: index * 0.18 }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function Starters({
  sourceLabel,
  canAsk,
  onAsk,
}: Pick<MessageListProps, "sourceLabel" | "canAsk" | "onAsk">) {
  return (
    <div className="grid justify-items-center gap-5 py-10 text-center md:py-20">
      <Image src="/ai.png" alt="" width={88} height={88} />
      <div className="grid gap-1.5">
        <h2 className="text-xl font-bold">What would you like to know?</h2>
        <p className="text-muted-foreground wrap-anywhere">Answers will cite {sourceLabel}.</p>
      </div>
      <ul className="flex flex-wrap justify-center gap-2">
        {STARTER_QUESTIONS.map((question) => (
          <li key={question}>
            <Button
              variant="outline"
              className="rounded-full"
              disabled={!canAsk}
              onClick={() => onAsk(question)}
            >
              {question}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MessageList({
  messages,
  sourceLabel,
  canAsk,
  isGenerating,
  isUnanswered,
  onAsk,
  onRetry,
  onEdit,
  onReact,
}: MessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const end = useIntersection(endRef as RefObject<HTMLElement>, BOTTOM_OBSERVER);
  const isAtEnd = end?.isIntersecting ?? true;
  const wasAtEnd = useRef(true);
  const [contentRef, { height }] = useMeasure<HTMLDivElement>();
  const lastRole = messages.at(-1)?.role;

  useEffect(() => {
    wasAtEnd.current = isAtEnd;
  }, [isAtEnd]);

  useEffect(() => {
    if (wasAtEnd.current || lastRole === "user") endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, lastRole, isGenerating, height]);

  return (
    <div className="relative min-h-0 flex-1">
      <div className="h-full overflow-y-auto">
        <div ref={contentRef} className="mx-auto w-full max-w-3xl px-4 py-4">
          {messages.length === 0 ? (
            <Starters sourceLabel={sourceLabel} canAsk={canAsk} onAsk={onAsk} />
          ) : (
            <div role="log" aria-labelledby="messages-heading">
              <h2 id="messages-heading" className="sr-only">
                Messages
              </h2>
              <ol className="grid gap-5">
                {messages.map((message, index) => (
                  <MessageItem
                    key={`${index}-${message.role}`}
                    message={message}
                    onReact={onReact}
                    onEdit={message.role === "user" && !isGenerating ? onEdit : undefined}
                  />
                ))}
              </ol>
            </div>
          )}
          <div role="status" className="pt-5">
            {isGenerating && <ThinkingIndicator />}
            {isUnanswered && (
              <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm">
                <span>This question hasn&apos;t been answered.</span>
                <Button size="sm" variant="outline" disabled={!canAsk} onClick={onRetry}>
                  <RotateCw aria-hidden="true" />
                  Retry
                </Button>
              </div>
            )}
          </div>
          <div ref={endRef} className="h-px" />
        </div>
      </div>
      <AnimatePresence>
        {!isAtEnd && messages.length > 0 && (
          <m.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute inset-x-0 bottom-3 mx-auto w-fit"
          >
            <Button
              variant="outline"
              size="icon"
              className="glass-strong rounded-full"
              aria-label="Scroll to latest message"
              onClick={() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })}
            >
              <ArrowDown aria-hidden="true" />
            </Button>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
