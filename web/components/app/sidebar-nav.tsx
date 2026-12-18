"use client";

import { LeftToRightListBulletIcon, TaskDaily01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { TodoList } from "@/lib/api";
import { Icon } from "@/components/ui/icon";

// Desktop sidebar list links. The open list is marked in blue ("where you are").
export function SidebarNav({ lists }: { lists: TodoList[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {lists.map((list) => {
        const href = `/lists/${list.id}`;
        const active = pathname === href;
        return (
          <li key={list.id}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-label ${
                active ? "bg-accent-soft text-accent" : "text-ink hover:bg-tint"
              }`}
            >
              <Icon icon={LeftToRightListBulletIcon} size={18} className={active ? "" : "text-muted"} />
              <span className="flex-1 truncate">{list.name}</span>
              {list.open_count > 0 && (
                <span className="text-caption text-muted">{list.open_count}</span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// "Your lists" heading doubles as the link back to the overview page (Todoist's "My Projects").
export function SidebarHome() {
  return <HomeLink active={usePathname() === "/lists"} />;
}

// Server-safe version shown while the current path streams in (Cache Components needs Suspense here).
export function HomeLink({ active = false }: { active?: boolean }) {
  return (
    <Link
      href="/lists"
      aria-current={active ? "page" : undefined}
      className={`mt-4 mb-1 flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-label ${
        active ? "bg-accent-soft text-accent" : "text-muted hover:bg-tint hover:text-ink"
      }`}
    >
      <Icon icon={TaskDaily01Icon} size={18} />
      Your lists
    </Link>
  );
}
