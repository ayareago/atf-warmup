"use client";

import { CheckmarkCircle02Icon, ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { useId, useState, type ComponentProps } from "react";
import { Icon } from "./icon";

type Props = Omit<ComponentProps<"input">, "placeholder" | "id"> & {
  label: string;
  error?: string;
  hint?: string;
  /** Green line with a tick, for "it worked". Shown when there's no error. */
  success?: string;
};

/*
  Floating-label field: the label sits inside the box and moves up when the
  field is focused or filled (Figma component "Field"). The move is a transform,
  150ms ease-out, so it stays smooth. The label stays visible while typing.
*/
export function Field({ label, error, hint, success, type = "text", className = "", ...input }: Props) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const noteId = error || hint || success ? `${id}-note` : undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div
        className={`relative h-[60px] rounded-2xl border bg-surface transition-[border-color,box-shadow] duration-150 ${
          error
            ? "border-danger shadow-[inset_0_0_0_0.5px_var(--danger)]"
            : "border-line focus-within:border-accent focus-within:shadow-[inset_0_0_0_0.5px_var(--accent)]"
        }`}
      >
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          placeholder=" "
          aria-invalid={error ? true : undefined}
          aria-describedby={noteId}
          className={`peer absolute inset-0 h-full w-full rounded-2xl bg-transparent pt-[26px] pb-2 pl-4 text-body text-ink outline-none focus-visible:outline-none ${
            isPassword ? "pr-14" : "pr-4"
          }`}
          {...input}
        />
        <label
          htmlFor={id}
          className={`pointer-events-none absolute top-[18px] left-4 origin-left text-body transition-transform duration-150 ease-out peer-focus:-translate-y-[9px] peer-focus:scale-[0.8125] peer-[:not(:placeholder-shown)]:-translate-y-[9px] peer-[:not(:placeholder-shown)]:scale-[0.8125] ${
            error ? "text-danger" : "text-muted peer-focus:text-accent"
          }`}
        >
          {label}
        </label>
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ink"
          >
            <Icon icon={show ? ViewOffSlashIcon : ViewIcon} />
          </button>
        )}
      </div>
      {error || !success ? (
        (error || hint) && (
          <p id={noteId} className={`text-caption ${error ? "text-danger" : "text-muted"}`}>
            {error || hint}
          </p>
        )
      ) : (
        // Keyed by the text, so each new confirmation rises in again.
        <p
          key={success}
          id={noteId}
          role="status"
          className="flex items-center gap-1.5 text-caption text-success transition-[opacity,transform] duration-200 ease-out-strong starting:translate-y-1 starting:opacity-0"
        >
          <Icon icon={CheckmarkCircle02Icon} size={16} />
          {success}
        </p>
      )}
    </div>
  );
}
