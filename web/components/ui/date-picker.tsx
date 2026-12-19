"use client";

import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  CalendarAdd01Icon,
  CancelCircleIcon,
  Sofa01Icon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";
import * as Popover from "@radix-ui/react-popover";
import { useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { DayPicker, type ChevronProps } from "react-day-picker";
import { Icon } from "@/components/ui/icon";

/*
  The date picker for items, used when adding an item and when changing one.
  Built on two existing libraries instead of our own: react-day-picker for the calendar
  (the same one shadcn/ui's Calendar wraps) and Radix Popover for the floating panel
  (focus, Escape, clicking outside, staying on screen). We only style them.

  Layout follows Todoist: the chosen date on top, quick picks with their date on the
  right, then a month calendar.

  Dates are plain "YYYY-MM-DD" strings in the user's own time zone.
*/

const pad = (n: number) => String(n).padStart(2, "0");
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (iso: string, days: number) => {
  const d = fromISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};

const noop = () => () => {};

/** Today's date in the user's time zone, or null while the server renders. */
export function useToday(): string | null {
  return useSyncExternalStore(noop, () => toISO(new Date()), () => null);
}

// Days until the next given weekday (0 = Sunday), never 0: "next Monday" on a Monday is a week away.
const until = (iso: string, weekday: number) => (weekday - fromISO(iso).getDay() + 7) % 7 || 7;

const weekdayShort = (iso: string) => fromISO(iso).toLocaleDateString("en-GB", { weekday: "short" });
const dayMonth = (iso: string) =>
  fromISO(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

function Chevron({ orientation }: ChevronProps) {
  return <Icon icon={orientation === "left" ? ArrowLeft01Icon : ArrowRight01Icon} size={16} />;
}

function Panel({ value, onPick }: { value: string | null; onPick: (value: string | null) => void }) {
  const today = useToday() ?? toISO(new Date());
  const picks = [
    { label: "Today", icon: Calendar03Icon, tone: "text-accent", value: today, hint: weekdayShort(today) },
    {
      label: "Tomorrow",
      icon: Sun03Icon,
      tone: "text-[#e8930c]",
      value: addDays(today, 1),
      hint: weekdayShort(addDays(today, 1)),
    },
    {
      label: "Next week",
      icon: CalendarAdd01Icon,
      tone: "text-[#8b5cf6]",
      value: addDays(today, until(today, 1)),
      hint: dayMonth(addDays(today, until(today, 1))),
    },
    {
      label: "Next weekend",
      icon: Sofa01Icon,
      tone: "text-[#3b82f6]",
      value: addDays(today, until(today, 6)),
      hint: dayMonth(addDays(today, until(today, 6))),
    },
  ];
  const selected = value ? fromISO(value) : undefined;

  return (
    // Stacked on phones; quick picks beside the calendar on wider screens, so it fits above or below the row.
    <div className="flex flex-col sm:flex-row">
      <div className="flex flex-col border-line sm:w-[256px] sm:border-r">
        <p className="border-b border-line px-4 py-2.5 text-label text-ink">
          {value
            ? fromISO(value).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
            : <span className="text-muted">No date</span>}
        </p>

        <div className="border-b border-line p-1.5 sm:border-b-0">
          {picks.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onPick(p.value)}
              className="flex h-9 w-full items-center gap-3 rounded-[10px] px-2.5 text-label text-ink hover:bg-tint"
            >
              <Icon icon={p.icon} size={18} className={p.tone} />
              <span className="flex-1 text-left font-medium whitespace-nowrap">{p.label}</span>
              <span className="text-caption whitespace-nowrap text-muted">{p.hint}</span>
            </button>
          ))}
          {value && (
            <button
              type="button"
              onClick={() => onPick(null)}
              className="flex h-9 w-full items-center gap-3 rounded-[10px] px-2.5 text-label text-ink hover:bg-tint"
            >
              <Icon icon={CancelCircleIcon} size={18} className="text-muted" />
              <span className="flex-1 text-left font-medium">No date</span>
            </button>
          )}
        </div>
      </div>

      <DayPicker
        mode="single"
        selected={selected}
        defaultMonth={selected ?? fromISO(today)}
        onSelect={(d) => d && onPick(toISO(d))}
        disabled={{ before: fromISO(today) }}
        weekStartsOn={1}
        components={{ Chevron }}
        classNames={{
          root: "px-2.5 pt-1.5 pb-2.5 sm:w-[276px] sm:pt-2.5",
          months: "relative",
          month: "flex flex-col gap-1",
          month_caption: "flex h-8 items-center px-1.5 text-label font-semibold text-ink",
          nav: "absolute top-0 right-0 flex",
          button_previous:
            "grid size-8 place-items-center rounded-full text-muted hover:bg-tint hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent",
          button_next: "grid size-8 place-items-center rounded-full text-muted hover:bg-tint hover:text-ink",
          month_grid: "w-full border-collapse",
          weekday: "h-7 text-caption font-normal text-muted",
          day: "p-0 text-center",
          day_button:
            "mx-auto grid size-8 place-items-center rounded-full text-label text-ink transition-colors duration-100 hover:bg-tint",
          today: "[&>button]:font-semibold [&>button]:text-accent",
          selected:
            "[&>button]:bg-accent [&>button]:font-semibold [&>button]:!text-on-accent [&>button]:hover:bg-accent",
          disabled: "[&>button]:cursor-default [&>button]:text-muted/40 [&>button]:hover:bg-transparent",
          outside: "invisible",
        }}
      />
    </div>
  );
}

/*
  Wraps any button: clicking it opens the picker beside it. Picking a date closes it.
  onOpenChange lets the add row stay open while the picker has focus.
*/
export function DatePopover({
  value,
  onChange,
  open,
  onOpenChange,
  align = "start",
  onClosed,
  anchor,
  children,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  align?: "start" | "end";
  /** Called as the picker closes, instead of moving focus back to the button. */
  onClosed?: () => void;
  /** Position the picker against this element instead of the button (so it never covers it). */
  anchor?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      {anchor && <Popover.Anchor virtualRef={anchor} />}
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          collisionPadding={12}
          onCloseAutoFocus={
            onClosed
              ? (e) => {
                  e.preventDefault();
                  onClosed();
                }
              : undefined
          }
          className="z-50 max-h-(--radix-popover-content-available-height) w-[280px] sm:w-auto origin-(--radix-popover-content-transform-origin) overflow-y-auto rounded-2xl [scrollbar-width:thin] border border-line bg-surface shadow-menu transition-[opacity,transform] duration-150 ease-out starting:scale-[0.97] starting:opacity-0"
        >
          <Panel
            value={value}
            onPick={(v) => {
              onOpenChange(false);
              if (v !== value) onChange(v);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
