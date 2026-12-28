"use client";

import { ArrowUp, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useDebounce, useLocalStorage, useNetworkState } from "react-use";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import type { ChatMessage } from "@/lib/api";
import { chatStorage } from "@/lib/chat-storage";

const DRAFT_SAVE_DELAY_MS = 300;
const MAX_QUESTION_LENGTH = 4000;

type ComposerProps = Readonly<{
  chatId: number;
  sourceLabel: string;
  isSourceReady: boolean;
  isGenerating: boolean;
  editing: ChatMessage | null;
  onCancelEdit: () => void;
  onSubmit: (question: string) => void;
  onStop: () => void;
}>;

function useDraft(chatId: number, editing: ChatMessage | null) {
  const [saved, save] = useLocalStorage(chatStorage.draftKey(chatId), "");
  const [value, setValue] = useState(editing?.content ?? saved ?? "");
  useDebounce(
    () => {
      if (!editing) save(value);
    },
    DRAFT_SAVE_DELAY_MS,
    [value],
  );

  const clear = () => {
    setValue(editing ? (saved ?? "") : "");
    if (!editing) save("");
  };

  return { value, setValue, clear };
}

export function Composer({
  chatId,
  sourceLabel,
  isSourceReady,
  isGenerating,
  editing,
  onCancelEdit,
  onSubmit,
  onStop,
}: ComposerProps) {
  const { online = true } = useNetworkState();
  const { value, setValue, clear } = useDraft(chatId, editing);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const question = value.trim();
  const canSubmit = question !== "" && isSourceReady && online && !isGenerating;

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const submit = () => {
    if (!canSubmit) return;
    clear();
    onSubmit(question);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      if (isGenerating) onStop();
      else if (editing) onCancelEdit();
      return;
    }
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  const hint = !online
    ? "You're offline. Your draft is saved."
    : isSourceReady
      ? "Enter to send · Shift+Enter for a new line"
      : "This source has no ready documents yet.";

  return (
    <form onSubmit={handleSubmit}>
      {editing && (
        <div className="text-muted-foreground flex items-center justify-between gap-2 pb-2 pl-3 text-sm">
          <span>Editing replaces this question and everything after it.</span>
          <Button type="button" variant="ghost" size="sm" onClick={onCancelEdit}>
            <X aria-hidden="true" />
            Cancel edit
          </Button>
        </div>
      )}
      <InputGroup className="glass-strong rounded-2xl">
        <InputGroupTextarea
          ref={inputRef}
          rows={1}
          value={value}
          maxLength={MAX_QUESTION_LENGTH}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question"
          aria-label={`Ask about ${sourceLabel}`}
          aria-describedby="composer-hint"
          className="max-h-48 min-h-11 px-4"
        />
        <InputGroupAddon align="block-end" className="justify-between pt-0">
          <span id="composer-hint" className="pl-1 text-xs font-normal">
            {hint}
          </span>
          {isGenerating ? (
            <InputGroupButton
              size="icon-sm"
              variant="destructive"
              className="rounded-full"
              aria-label="Stop generating"
              onClick={onStop}
            >
              <Square className="fill-current" aria-hidden="true" />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              className="rounded-full"
              aria-label="Send question"
              disabled={!canSubmit}
            >
              <ArrowUp aria-hidden="true" />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
