import { UserGroupIcon } from "@hugeicons/core-free-icons";
import type { TodoList } from "@/lib/api";
import { Icon } from "@/components/ui/icon";

/** "Shared by Ayo" on lists shared with you, "Shared with 2 people" on yours. Null if not shared. */
export function sharedText(list: TodoList) {
  if (list.role === "editor") return `Shared by ${list.owner_name ?? "someone"}`;
  const n = list.member_count ?? 0;
  if (n === 0) return null;
  return `Shared with ${n === 1 ? "1 person" : `${n} people`}`;
}

export function SharedNote({ list, className = "" }: { list: TodoList; className?: string }) {
  const text = sharedText(list);
  if (!text) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-caption text-muted ${className}`}>
      <Icon icon={UserGroupIcon} size={14} />
      {text}
    </span>
  );
}
