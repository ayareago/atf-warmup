"use client";

import { ArrowDown01Icon, Logout03Icon, Settings01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logOut } from "@/app/(auth)/actions";
import { Avatar } from "@/components/ui/bits";
import { Icon } from "@/components/ui/icon";

const rowClass =
  "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-label text-ink hover:bg-tint";

/*
  Account menu, opened from your name at the top (Todoist pattern).
  Phone: a sheet from the bottom with a dimmed page behind.
  Desktop: a small dropdown under the name.
*/
export function ProfileMenu({ name, email }: { name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const firstName = name.split(/\s+/)[0];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onClick);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="-ml-1 flex h-11 items-center gap-2.5 rounded-full py-1 pr-2 pl-1 hover:bg-tint"
      >
        <Avatar name={name} />
        <span className="text-label text-ink">{firstName}</span>
        <Icon icon={ArrowDown01Icon} size={16} className="text-muted" />
      </button>

      {open && (
        <>
          {/* Inside the menu's box, so the outside-tap check can't see it: it closes the sheet itself. */}
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-[var(--overlay)] transition-opacity duration-200 starting:opacity-0 lg:hidden"
          />
          <div
            role="menu"
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-surface px-2 pt-2.5 pb-8 shadow-menu transition-[opacity,transform] duration-200 ease-out starting:translate-y-6 starting:opacity-0 lg:absolute lg:inset-x-auto lg:top-full lg:bottom-auto lg:left-0 lg:mt-1 lg:w-[256px] lg:origin-top-left lg:rounded-[20px] lg:border lg:border-line lg:p-2 lg:starting:translate-y-0 lg:starting:scale-[0.97]"
          >
            <span className="mx-auto mb-2 block h-1 w-9 rounded-full bg-line lg:hidden" aria-hidden="true" />
            <div className="flex items-center gap-3 px-3 pt-2.5 pb-3">
              <Avatar name={name} />
              <div className="min-w-0">
                <p className="truncate text-label text-ink">{name}</p>
                <p className="truncate text-caption text-muted">{email}</p>
              </div>
            </div>
            <div className="mb-1 h-px bg-line" />
            <Link href="/settings" role="menuitem" className={rowClass} onClick={() => setOpen(false)}>
              <Icon icon={Settings01Icon} />
              Settings
            </Link>
            <form action={logOut}>
              <button type="submit" role="menuitem" className={rowClass}>
                <Icon icon={Logout03Icon} />
                Log out
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
