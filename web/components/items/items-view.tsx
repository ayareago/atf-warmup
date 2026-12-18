"use client";

import { Delete02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { addItem, deleteItem, editItem, toggleItem } from "@/app/(app)/actions";
import type { TodoItem } from "@/lib/api";
import { Card } from "@/components/ui/bits";
import { Icon } from "@/components/ui/icon";
import { AddRow } from "@/components/lists/add-row";

export type Filter = "all" | "open" | "done";

type Change = { type: "toggle"; id: string; done: boolean } | { type: "remove"; id: string };

/*
  The items of one list. Ticking is optimistic: the circle fills at once and
  the server catches up. No animation on ticking, because people do it all the time.
*/
export function ItemsView({ listId, items, filter }: { listId: string; items: TodoItem[]; filter: Filter }) {
  const [shown, change] = useOptimistic(items, (current, c: Change) =>
    c.type === "toggle"
      ? current.map((i) => (i.id === c.id ? { ...i, done: c.done } : i))
      : current.filter((i) => i.id !== c.id),
  );
  const [, startTransition] = useTransition();

  const toggle = (id: string, done: boolean) =>
    startTransition(async () => {
      change({ type: "toggle", id, done });
      await toggleItem(id, done);
    });
  const remove = (id: string) =>
    startTransition(async () => {
      change({ type: "remove", id });
      await deleteItem(id);
    });

  const open = shown.filter((i) => !i.done);
  const done = shown.filter((i) => i.done);
  const add = useMemo(() => addItem.bind(null, listId), [listId]);

  return (
    <div className="flex flex-col gap-4">
      {filter !== "done" && (
        <Card>
          <ul>
            {open.map((item) => (
              <ItemRow key={item.id} item={item} onToggle={toggle} onRemove={remove} />
            ))}
          </ul>
          <AddRow label="Add item" name="text" maxLength={500} action={add} />
        </Card>
      )}

      {filter !== "open" && done.length > 0 && (
        <Card className="pt-3.5">
          <h2 className="text-label text-muted">Completed ({done.length})</h2>
          <ul>
            {done.map((item) => (
              <ItemRow key={item.id} item={item} onToggle={toggle} onRemove={remove} />
            ))}
          </ul>
        </Card>
      )}

      {filter === "done" && done.length === 0 && (
        <p className="px-1 text-muted">Nothing done yet. Tick an item and it moves here.</p>
      )}
    </div>
  );
}

function ItemRow({
  item,
  onToggle,
  onRemove,
}: {
  item: TodoItem;
  onToggle: (id: string, done: boolean) => void;
  onRemove: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, startSaving] = useTransition();
  const cancelled = useRef(false);

  const save = (value: string) => {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    if (value.trim() === item.text) return setEditing(false);
    startSaving(async () => {
      const result = await editItem(item.id, value);
      if (result.error) setError(result.error);
      else {
        setError(undefined);
        setEditing(false);
      }
    });
  };

  if (editing) {
    return (
      <li className="border-b border-line py-1.5 last:border-b-0">
        <div className="flex items-center gap-3">
          <input
            defaultValue={item.text}
            autoFocus
            maxLength={500}
            aria-label="Edit item"
            aria-invalid={error ? true : undefined}
            disabled={saving}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                cancelled.current = true;
                setError(undefined);
                setEditing(false);
              }
            }}
            onBlur={(e) => save(e.currentTarget.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-accent bg-surface px-3 text-body text-ink outline-none focus-visible:outline-none"
          />
          <button
            type="button"
            aria-label={`Delete ${item.text}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              cancelled.current = true;
              onRemove(item.id);
            }}
            className="grid size-11 place-items-center rounded-full text-danger hover:bg-tint"
          >
            <Icon icon={Delete02Icon} />
          </button>
        </div>
        {error && <p className="pt-1 text-caption text-danger">{error}</p>}
      </li>
    );
  }

  return (
    <li className="flex min-h-[52px] items-center gap-1 border-b border-line last:border-b-0">
      <label className="-ml-2.5 grid size-11 shrink-0 cursor-pointer place-items-center">
        <input
          type="checkbox"
          checked={item.done}
          onChange={(e) => onToggle(item.id, e.target.checked)}
          aria-label={item.done ? `Mark ${item.text} as not done` : `Mark ${item.text} as done`}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={`grid size-6 place-items-center rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
            item.done ? "bg-accent text-on-accent" : "border-[1.5px] border-muted/70"
          }`}
        >
          {item.done && <Icon icon={Tick02Icon} size={16} strokeWidth={2} />}
        </span>
      </label>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={`min-w-0 flex-1 py-3.5 text-left text-body break-words ${
          item.done ? "text-done line-through" : "text-ink"
        }`}
      >
        {item.text}
      </button>
      {/* Always shown, in quiet grey, so a first-time user can find delete without instructions. */}
      <button
        type="button"
        onClick={() => onRemove(item.id)}
        aria-label={`Delete ${item.text}`}
        className="-mr-2.5 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-tint hover:text-danger"
      >
        <Icon icon={Delete02Icon} size={18} />
      </button>
    </li>
  );
}
