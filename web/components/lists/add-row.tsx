"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { ActionState } from "@/app/(app)/actions";
import { AddIcon } from "@/components/ui/bits";

type Props = {
  label: string;
  name: string;
  maxLength: number;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  startOpen?: boolean;
};

/*
  "+ Add item" / "+ New list". Tap it and it turns into a text box.
  After adding, the box stays open and empty so you can type the next one (Todoist behaviour).
  Escape or leaving it empty closes it.
*/
export function AddRow({ label, name, maxLength, action, startOpen = false }: Props) {
  const [open, setOpen] = useState(startOpen);
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      inputRef.current?.focus();
    }
  }, [state]);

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

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-1.5 py-2">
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
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          onBlur={(e) => !e.currentTarget.value && !pending && setOpen(false)}
          className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-accent bg-surface px-3 text-body text-ink outline-none placeholder:text-muted focus-visible:outline-none"
        />
        <button
          type="submit"
          disabled={pending}
          onMouseDown={(e) => e.preventDefault()}
          className="h-11 rounded-full px-3 text-label text-accent disabled:opacity-60"
        >
          Add
        </button>
      </div>
      {state.error && <p className="pl-9 text-caption text-danger">{state.error}</p>}
    </form>
  );
}
