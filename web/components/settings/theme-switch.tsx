"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark" | "system";

// The choice lives in this browser (localStorage). The script in app/layout.tsx applies it before paint.
const subscribe = (onChange: () => void) => {
  window.addEventListener("themechange", onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener("themechange", onChange);
    window.removeEventListener("storage", onChange);
  };
};
const read = (): Theme => (localStorage.getItem("theme") as Theme | null) ?? "system";

function apply(theme: Theme) {
  if (theme === "system") {
    localStorage.removeItem("theme");
    delete document.documentElement.dataset.theme;
  } else {
    localStorage.setItem("theme", theme);
    document.documentElement.dataset.theme = theme;
  }
  window.dispatchEvent(new Event("themechange"));
}

export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, read, () => "system" as Theme);
  const options: { key: Theme; label: string }[] = [
    { key: "light", label: "Light" },
    { key: "dark", label: "Dark" },
    { key: "system", label: "System" },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Appearance"
      className="flex self-start rounded-full border border-glass-line bg-glass p-1"
    >
      {options.map((o) => {
        const active = o.key === theme;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => apply(o.key)}
            className={`rounded-full px-4 py-2 text-label ${
              active ? "bg-accent text-on-accent" : "text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
