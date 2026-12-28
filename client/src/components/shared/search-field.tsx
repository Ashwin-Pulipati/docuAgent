"use client";

import { Search, X } from "lucide-react";
import { useRef } from "react";
import { useKey } from "react-use";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

type SearchFieldProps = Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}>;

const isSearchShortcut = (event: KeyboardEvent) =>
  event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);

export function SearchField({ label, value, onChange }: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useKey(isSearchShortcut, (event) => {
    event.preventDefault();
    inputRef.current?.focus();
  });

  return (
    <InputGroup className="bg-card/50 h-10 w-full rounded-xl sm:max-w-md">
      <InputGroupAddon>
        <Search aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        aria-label={label}
        aria-keyshortcuts="Control+K Meta+K"
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-sm"
            aria-label="Clear search"
            onClick={() => {
              onChange("");
              inputRef.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
