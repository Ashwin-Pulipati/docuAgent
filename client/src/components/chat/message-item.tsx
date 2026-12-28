import { cn } from "cn";
import { Check, Copy, Pencil } from "lucide-react";
import * as m from "motion/react-m";
import Image from "next/image";
import { memo, useState } from "react";
import { useCopyToClipboard, useTimeoutFn } from "react-use";
import { Button } from "@/components/ui/button";
import { useAvatarPreference } from "@/hooks/use-avatar-preference";
import type { ChatMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { CitationList } from "./citation-list";
import { Markdown } from "./markdown";
import { ReactionList, ReactionPicker } from "./reactions";

const COPIED_FEEDBACK_MS = 1600;

function CopyButton({ text }: Readonly<{ text: string }>) {
  const [, copy] = useCopyToClipboard();
  const [isCopied, setIsCopied] = useState(false);
  const [, , restart] = useTimeoutFn(() => setIsCopied(false), COPIED_FEEDBACK_MS);

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Copy message"
        onClick={() => {
          copy(text);
          setIsCopied(true);
          restart();
        }}
      >
        {isCopied ? (
          <Check className="text-orchid" aria-hidden="true" />
        ) : (
          <Copy aria-hidden="true" />
        )}
      </Button>
      <span role="status" className="sr-only">
        {isCopied ? "Message copied" : ""}
      </span>
    </>
  );
}

type MessageItemProps = Readonly<{
  message: ChatMessage;
  onReact: (messageId: number, emoji: string) => void;
  onEdit?: (message: ChatMessage) => void;
}>;

export const MessageItem = memo(function MessageItem({
  message,
  onReact,
  onEdit,
}: MessageItemProps) {
  const { avatar } = useAvatarPreference();
  const isUser = message.role === "user";
  const isSaved = message.id > 0;
  const react = (emoji: string) => onReact(message.id, emoji);

  return (
    <m.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className={cn("group flex items-start gap-3", isUser && "flex-row-reverse")}
    >
      <Image
        src={isUser ? `/${avatar}-user.png` : "/ai.png"}
        alt=""
        width={36}
        height={36}
        className="hidden size-9 shrink-0 rounded-full object-cover sm:block"
      />
      <div
        className={cn(
          "grid max-w-full min-w-0 gap-1.5 sm:max-w-[85%]",
          isUser && "justify-items-end",
        )}
      >
        <article
          aria-label={isUser ? "You" : "DocuAgent"}
          className={cn(
            "glass-tile max-w-full min-w-0 rounded-2xl px-4 py-3 text-[0.9375rem] leading-relaxed",
            isUser ? "bg-pastel rounded-tr-sm" : "rounded-tl-sm",
          )}
        >
          {isUser ? (
            <p className="wrap-anywhere whitespace-pre-wrap">{message.content}</p>
          ) : (
            <Markdown content={message.content} />
          )}
          {message.citations && message.citations.length > 0 && (
            <CitationList citations={message.citations} />
          )}
        </article>
        <div className={cn("flex flex-wrap items-center gap-1", isUser && "flex-row-reverse")}>
          {message.reactions && message.reactions.length > 0 && (
            <ReactionList reactions={message.reactions} onReact={react} />
          )}
          {isSaved && (
            <div className="flex items-center transition-opacity pointer-fine:opacity-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:opacity-100 pointer-fine:has-data-[state=open]:opacity-100">
              <CopyButton text={message.content} />
              <ReactionPicker onReact={react} />
              {onEdit && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Edit question"
                  onClick={() => onEdit(message)}
                >
                  <Pencil aria-hidden="true" />
                </Button>
              )}
              <time dateTime={message.created_at} className="text-muted-foreground px-1.5 text-xs">
                {formatDate(message.created_at)}
              </time>
            </div>
          )}
        </div>
      </div>
    </m.li>
  );
});
