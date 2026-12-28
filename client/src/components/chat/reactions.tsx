import { SmilePlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Reaction } from "@/lib/api";
import { pluralize } from "@/lib/format";

const CHOICES = [
  { emoji: "👍", label: "Thumbs up" },
  { emoji: "👎", label: "Thumbs down" },
  { emoji: "❤️", label: "Heart" },
  { emoji: "🎉", label: "Celebrate" },
  { emoji: "💡", label: "Insightful" },
  { emoji: "🤔", label: "Thinking" },
  { emoji: "👀", label: "Eyes" },
  { emoji: "🔥", label: "Fire" },
  { emoji: "✅", label: "Verified" },
  { emoji: "❓", label: "Question" },
] as const;

type ReactHandler = (emoji: string) => void;

export function ReactionPicker({ onReact }: Readonly<{ onReact: ReactHandler }>) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Add reaction">
          <SmilePlus aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Choose a reaction" className="grid w-auto grid-cols-5 gap-1 p-2">
        {CHOICES.map(({ emoji, label }) => (
          <Button
            key={emoji}
            variant="ghost"
            size="icon"
            className="text-lg"
            aria-label={label}
            onClick={() => {
              onReact(emoji);
              setIsOpen(false);
            }}
          >
            {emoji}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

type ReactionListProps = Readonly<{ reactions: readonly Reaction[]; onReact: ReactHandler }>;

export function ReactionList({ reactions, onReact }: ReactionListProps) {
  return (
    <ul aria-label="Reactions" className="flex flex-wrap gap-1">
      {reactions.map(({ emoji, count, user_reacted }) => (
        <li key={emoji}>
          <Button
            variant={user_reacted ? "secondary" : "outline"}
            size="xs"
            className="h-7 rounded-full"
            aria-pressed={user_reacted}
            aria-label={`${emoji} ${pluralize(count, "reaction")}`}
            onClick={() => onReact(emoji)}
          >
            {emoji} {count}
          </Button>
        </li>
      ))}
    </ul>
  );
}
