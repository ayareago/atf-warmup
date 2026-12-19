"use client";

import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { ActionState } from "@/app/(app)/actions";
import { AddIcon } from "@/components/ui/bits";
import { DatePopover, useToday } from "@/components/ui/date-picker";
import { Icon } from "@/components/ui/icon";
import { describeDue } from "@/components/items/due-date";

type Props = {
  label: string;
  name: string;
  maxLength: number;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  startOpen?: boolean;
  /** Show a Date button under the box, so the item can get a due date as it's added. */
  dated?: boolean;
};

/*
  "+ Add item" / "+ New list". Tap it and it turns into a text box.
  After adding, the box stays open and empty so you can type the next one (Todoist behaviour).
  The box empties the moment you press Enter, not when the server answers; if saving fails,
  the text (and date) come back with the error. Escape or leaving it empty closes it.
*/
export function AddRow({ label, name, maxLength, action, startOpen = false, dated = false }: Props) {
  const [open, setOpen] = useState(startOpen);
  const [due, setDue] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const last = useRef<{ value: string; due: string | null }>({ value: "", due: null });
  const today = useToday();

  useEffect(() => {
    if (state.error && inputRef.current && !inputRef.current.value) {
      inputRef.current.value = last.current.value;
      setDue(last.current.due);
    }
  }, [state]);

  const close = () => {
    setOpen(false);
    setDue(null);
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    last.current = { value: String(formData.get(name) ?? ""), due };
    formRef.current?.reset();
    setDue(null);
    inputRef.current?.focus();
    startTransition(() => formAction(formData));
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-[52px] w-full items-center gap-3 text-left text-body text-muted hover:text-ink"
      >
        <AddIcon />
        {label}
      </button>
    );
  }

  const info = due ? describeDue(due, today, false) : null;

  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-1.5 py-2">
      <div className="flex items-center gap-3">
        <AddIcon />
        <input
          ref={inputRef}
          name={name}
          autoFocus
          required
          maxLength={maxLength}
          aria-label={label}
          aria-invalid={state.error ? true : undefined}
          placeholder={label}
          autoComplete="off"
          onKeyDown={(e) => e.key === "Escape" && close()}
          onBlur={(e) => !e.currentTarget.value && !pending && !picking && !due && close()}
          className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-accent bg-surface px-3 text-body text-ink outline-none placeholder:text-muted focus-visible:outline-none"
        />
        <button
          type="submit"
          onMouseDown={(e) => e.preventDefault()}
          className="h-11 rounded-full px-3 text-label text-accent"
        >
          Add
        </button>
      </div>
      {dated && (
        <div className="pl-9">
          <input type="hidden" name="due_date" value={due ?? ""} />
          <DatePopover
            value={due}
            onChange={setDue}
            open={picking}
            onOpenChange={setPicking}
            onClosed={() => inputRef.current?.focus()}
            anchor={formRef}
          >
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              aria-label={info ? `Due ${info.label}. Change due date` : "Add a due date"}
              className={`relative flex h-9 items-center gap-1.5 rounded-full border px-3 text-label transition-colors duration-150 after:absolute after:-inset-1 hover:bg-tint ${
                info ? "border-accent/40 text-accent" : "border-line text-muted hover:text-ink"
              }`}
            >
              <Icon icon={Calendar03Icon} size={16} />
              {info ? info.label : "Date"}
            </button>
          </DatePopover>
        </div>
      )}
      {state.error && <p className="pl-9 text-caption text-danger">{state.error}</p>}
    </form>
  );
}
