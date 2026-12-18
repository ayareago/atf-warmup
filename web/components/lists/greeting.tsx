"use client";

import { Moon02Icon, Sun03Icon, SunriseIcon, SunsetIcon } from "@hugeicons/core-free-icons";
import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icon";

/*
  A greeting that follows the user's own clock, worked out in the browser (the server
  doesn't know their time zone). A few wordings per part of the day; which one shows
  is fixed for the day, so it doesn't change on every refresh.
*/

type Slot = { icon: typeof Sun03Icon; lines: ((name: string) => string)[] };

const SLOTS: Record<"morning" | "afternoon" | "evening" | "night", Slot> = {
  morning: {
    icon: SunriseIcon,
    lines: [(n) => `Good morning, ${n}`, (n) => `Morning, ${n}`, (n) => `Fresh start, ${n}`],
  },
  afternoon: {
    icon: Sun03Icon,
    lines: [(n) => `Good afternoon, ${n}`, (n) => `Afternoon, ${n}`, (n) => `Hope the day's going well, ${n}`],
  },
  evening: {
    icon: SunsetIcon,
    lines: [(n) => `Good evening, ${n}`, (n) => `Evening, ${n}`, (n) => `Winding down, ${n}?`],
  },
  night: {
    icon: Moon02Icon,
    lines: [(n) => `Working late, ${n}?`, (n) => `Still up, ${n}?`, (n) => `Quiet hours, ${n}`],
  },
};

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function pick(now: Date, name: string) {
  const h = now.getHours();
  const slot = h >= 5 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : h >= 17 && h < 22 ? "evening" : "night";
  const { icon, lines } = SLOTS[slot];
  const dayNumber = Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5);
  const day = now.getDay();

  // Now and then, name the day instead: Mondays, Fridays and weekends during the day.
  const namesDay = slot !== "night" && (day === 1 || day === 5 || day === 0 || day === 6) && dayNumber % 3 === 0;
  const text = namesDay ? `Happy ${DAYS[day]}, ${name}` : lines[dayNumber % lines.length](name);
  return { icon, text };
}

const noop = () => () => {};
// Re-read once a minute is plenty; the snapshot is the minute, so React only re-renders when it changes.
const minute = () => Math.floor(Date.now() / 6e4);

export function Greeting({ name }: { name: string }) {
  const first = name.split(/\s+/)[0] || name;
  const now = useSyncExternalStore(noop, minute, () => null);

  if (now === null) {
    // Server render: hold the space so nothing jumps when the real greeting appears.
    return (
      <h1 className="text-title-page opacity-0" aria-hidden="true">
        Hello, {first}
      </h1>
    );
  }

  const { icon, text } = pick(new Date(now * 6e4), first);
  return (
    <h1 className="flex items-center gap-3 text-title-page transition-opacity duration-300 ease-out starting:opacity-0">
      <Icon icon={icon} size={28} className="shrink-0 text-muted" />
      <span className="min-w-0">{text}</span>
    </h1>
  );
}
