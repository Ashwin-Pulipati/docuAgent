"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type BaseOptions = Readonly<{ title: string; description: string; actionLabel: string }>;

type NameOptions = BaseOptions &
  Readonly<{ label: string; initialValue?: string; suffix?: string; maxLength?: number }>;

export type ChoiceGroup = Readonly<{
  label: string;
  options: readonly Readonly<{ value: string; label: string }>[];
}>;

type ChoiceOptions = BaseOptions &
  Readonly<{ label: string; initialValue: string; groups: readonly ChoiceGroup[] }>;

type DialogRequest =
  | Readonly<{ kind: "confirm"; options: BaseOptions; resolve: (value: boolean) => void }>
  | Readonly<{ kind: "name"; options: NameOptions; resolve: (value: string | null) => void }>
  | Readonly<{ kind: "choice"; options: ChoiceOptions; resolve: (value: string | null) => void }>;

type Dialogs = Readonly<{
  confirm: (options: BaseOptions) => Promise<boolean>;
  promptName: (options: NameOptions) => Promise<string | null>;
  choose: (options: ChoiceOptions) => Promise<string | null>;
}>;

const DialogsContext = createContext<Dialogs | null>(null);

export function useDialogs(): Dialogs {
  const dialogs = useContext(DialogsContext);
  if (!dialogs) throw new Error("useDialogs must be used within DialogsProvider");
  return dialogs;
}

function findFocusOrigin(): HTMLElement | null {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return null;
  const triggerId = active.closest('[role="menu"]')?.getAttribute("aria-labelledby");
  return triggerId ? document.getElementById(triggerId) : active;
}

function NameForm({
  options,
  onSubmit,
  onCancel,
}: Readonly<{
  options: NameOptions;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}>) {
  const inputId = useId();
  const { suffix = "", initialValue = "", maxLength = 100 } = options;
  const [value, setValue] = useState(
    suffix && initialValue.toLowerCase().endsWith(suffix)
      ? initialValue.slice(0, -suffix.length)
      : initialValue,
  );
  const name = value.trim();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (name) onSubmit(`${name}${suffix}`);
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-6">
      <div className="grid gap-2">
        <Label htmlFor={inputId}>{options.label}</Label>
        <Input
          id={inputId}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={maxLength - suffix.length}
          autoComplete="off"
          required
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!name}>
          {options.actionLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

function ChoiceForm({
  options,
  onSubmit,
  onCancel,
}: Readonly<{
  options: ChoiceOptions;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}>) {
  const triggerId = useId();
  const [value, setValue] = useState(options.initialValue);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(value);
  };

  return (
    <form onSubmit={handleSubmit} className="grid min-w-0 gap-6">
      <div className="grid min-w-0 gap-2">
        <Label htmlFor={triggerId}>{options.label}</Label>
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger
            id={triggerId}
            className="w-full min-w-0 *:data-[slot=select-value]:truncate"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-w-[calc(100vw-3rem)]">
            {options.groups.map((group) => (
              <SelectGroup key={group.label}>
                <SelectLabel>{group.label}</SelectLabel>
                {group.options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">{options.actionLabel}</Button>
      </DialogFooter>
    </form>
  );
}

export function DialogsProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [request, setRequest] = useState<DialogRequest | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const focusOrigin = useRef<HTMLElement | null>(null);

  const open = useCallback((next: DialogRequest) => {
    focusOrigin.current = findFocusOrigin();
    setRequest(next);
    setIsOpen(true);
  }, []);

  const dialogs = useMemo<Dialogs>(
    () => ({
      confirm: (options) => new Promise((resolve) => open({ kind: "confirm", options, resolve })),
      promptName: (options) => new Promise((resolve) => open({ kind: "name", options, resolve })),
      choose: (options) => new Promise((resolve) => open({ kind: "choice", options, resolve })),
    }),
    [open],
  );

  const settle = (value: string | null) => {
    setIsOpen(false);
    if (request?.kind === "confirm") request.resolve(value !== null);
    else request?.resolve(value);
  };
  const cancel = () => settle(null);
  const handleOpenChange = (next: boolean) => {
    if (!next) cancel();
  };

  const restoreFocus = (event: Event) => {
    event.preventDefault();
    const origin = focusOrigin.current;
    (origin?.isConnected ? origin : document.getElementById("content"))?.focus();
  };

  return (
    <DialogsContext value={dialogs}>
      {children}
      <AlertDialog open={isOpen && request?.kind === "confirm"} onOpenChange={handleOpenChange}>
        <AlertDialogContent onCloseAutoFocus={restoreFocus}>
          <AlertDialogHeader>
            <AlertDialogTitle>{request?.options.title}</AlertDialogTitle>
            <AlertDialogDescription>{request?.options.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => settle("confirmed")}>
              {request?.options.actionLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog
        open={isOpen && request !== null && request.kind !== "confirm"}
        onOpenChange={handleOpenChange}
      >
        <DialogContent onCloseAutoFocus={restoreFocus} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{request?.options.title}</DialogTitle>
            <DialogDescription>{request?.options.description}</DialogDescription>
          </DialogHeader>
          {request?.kind === "name" && (
            <NameForm options={request.options} onSubmit={settle} onCancel={cancel} />
          )}
          {request?.kind === "choice" && (
            <ChoiceForm options={request.options} onSubmit={settle} onCancel={cancel} />
          )}
        </DialogContent>
      </Dialog>
    </DialogsContext>
  );
}
