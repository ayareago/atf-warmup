"use client";

import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import { DatePopover, useToday } from "@/components/ui/date-picker";

/*
  Due dates are plain dates ("2026-12-24"), so "today" and "overdue" are worked out
  in the browser, in the user's own time zone. The server doesn't know it, so it
  renders plain dates and the relative words ("Today", "Overdue") appear once the
  page is running.
*/

function daysBetween(from: string, to: string) {
  const [a, b] = [from, to].map((iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 864e5);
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
  shows the date (red when overdue). Either opens the date picker.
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
  const info = due ? describeDue(due, today, done) : null;

  return (
    <DatePopover value={due} onChange={onChange} open={open} onOpenChange={setOpen} align={info ? "start" : "end"}>
      {info ? (
        <button
          type="button"
          aria-label={`Due ${info.label}${info.overdue ? ", overdue" : ""}. Change due date for ${itemText}`}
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
          aria-label={`Add a due date to ${itemText}`}
          className="grid size-11 place-items-center rounded-full text-muted transition-[opacity,color,background-color] duration-150 hover:bg-tint hover:text-ink [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:data-[state=open]:opacity-100"
        >
          <Icon icon={Calendar03Icon} size={18} />
        </button>
      )}
    </DatePopover>
  );
}
