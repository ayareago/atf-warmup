"use client";

import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";

/*
  Due dates are plain dates ("2026-12-24"), so "today" and "overdue" are worked out
  in the browser, in the user's own time zone. The server doesn't know it, so it
  renders plain dates and the relative words ("Today", "Overdue") appear once the
  page is running.
*/

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return toISO(new Date(y, m - 1, d + days));
}

function daysBetween(from: string, to: string) {
  const [a, b] = [from, to].map((iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 864e5);
}

const noop = () => () => {};

/** Today's date in the user's time zone, or null while the server renders. */
export function useToday(): string | null {
  return useSyncExternalStore(noop, () => toISO(new Date()), () => null);
}

export function describeDue(due: string, today: string | null, done: boolean) {
  const [y, m, d] = due.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const short = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(today && Number(today.slice(0, 4)) !== y ? { year: "numeric" } : {}),
  });
  if (!today) return { label: short, overdue: false };

  const diff = daysBetween(today, due);
  const label =
    diff === 0
      ? "Today"
      : diff === 1
        ? "Tomorrow"
        : diff === -1
          ? "Yesterday"
          : diff > 1 && diff < 7
            ? date.toLocaleDateString("en-GB", { weekday: "long" })
            : short;
  return { label, overdue: diff < 0 && !done };
}

/*
  The date button on an item. Without a date it's a quiet calendar icon; with one it
  shows the date (red when overdue). Either opens a small menu of quick picks
  (Todoist's pattern), a date field for anything else, and Remove.
*/
export function DueDate({
  due,
  done,
  itemText,
  onChange,
}: {
  due: string | null;
  done: boolean;
  itemText: string;
  onChange: (due: string | null) => void;
}) {
  const today = useToday();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const pick = (value: string | null) => {
    setOpen(false);
    if (value !== due) onChange(value);
  };

  const info = due ? describeDue(due, today, done) : null;
  const base = today ?? toISO(new Date());
  const nextMonday = addDays(base, ((8 - new Date(`${base}T12:00`).getDay()) % 7) || 7);
  const picks = [
    { label: "Today", value: base },
    { label: "Tomorrow", value: addDays(base, 1) },
    { label: "Next week", value: nextMonday },
  ];

  return (
    <div ref={wrapRef} className="relative">
      {info ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={`Due ${info.label}${info.overdue ? ", overdue" : ""}. Change due date for ${itemText}`}
          aria-expanded={open}
          className={`-ml-1 flex items-center gap-1 rounded-md px-1 py-0.5 text-caption hover:bg-tint ${
            info.overdue ? "font-medium text-danger" : "text-muted"
          }`}
        >
          <Icon icon={Calendar03Icon} size={14} />
          {info.label}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={`Add a due date to ${itemText}`}
          aria-expanded={open}
          className="grid size-11 place-items-center rounded-full text-muted transition-[opacity,color,background-color] duration-150 hover:bg-tint hover:text-ink [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100 aria-expanded:opacity-100"
        >
          <Icon icon={Calendar03Icon} size={18} />
        </button>
      )}

      {open && (
        <div
          role="menu"
          className={`absolute top-full z-30 mt-1 w-[220px] rounded-2xl border border-line bg-surface p-1.5 shadow-menu transition-[opacity,transform] duration-200 ease-out starting:scale-[0.97] starting:opacity-0 ${
            info ? "left-0 origin-top-left" : "right-0 origin-top-right"
          }`}
        >
          {picks.map((p) => (
            <button
              key={p.label}
              type="button"
              role="menuitem"
              onClick={() => pick(p.value)}
              className="flex h-11 w-full items-center justify-between gap-3 rounded-[10px] px-3 text-label text-ink hover:bg-tint"
            >
              {p.label}
              <span className="text-caption text-muted">
                {new Date(`${p.value}T12:00`).toLocaleDateString("en-GB", { weekday: "short" })}
              </span>
            </button>
          ))}
          <label className="flex h-11 items-center gap-3 rounded-[10px] px-3 text-label text-ink hover:bg-tint">
            <span className="shrink-0">Pick a date</span>
            <input
              type="date"
              defaultValue={due ?? ""}
              onChange={(e) => e.currentTarget.value && pick(e.currentTarget.value)}
              className="min-w-0 flex-1 bg-transparent text-right text-caption text-muted outline-none"
            />
          </label>
          {due && (
            <button
              type="button"
              role="menuitem"
              onClick={() => pick(null)}
              className="flex h-11 w-full items-center rounded-[10px] px-3 text-label text-danger hover:bg-tint"
            >
              Remove date
            </button>
          )}
        </div>
      )}
    </div>
  );
}
