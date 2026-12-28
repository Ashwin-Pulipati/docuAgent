import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatSummary } from "@/lib/api";

type StarButtonProps = Readonly<{ chat: ChatSummary; onToggle: (chat: ChatSummary) => void }>;

export function StarButton({ chat, onToggle }: StarButtonProps) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={`Star ${chat.title}`}
      aria-pressed={chat.is_starred}
      onClick={() => onToggle(chat)}
    >
      <Star
        aria-hidden="true"
        className={chat.is_starred ? "fill-peach/30 text-peach" : "text-muted-foreground"}
      />
    </Button>
  );
}
