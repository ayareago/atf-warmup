"use client";

import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Delete02Icon, DragDropVerticalIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import {
  addItem,
  clearCompleted,
  deleteItem,
  editItem,
  reorderItems,
  setDueDate,
  toggleItem,
  type ActionState,
} from "@/app/(app)/actions";
import type { TodoItem } from "@/lib/api";
import { Card } from "@/components/ui/bits";
import { Icon } from "@/components/ui/icon";
import { AddRow } from "@/components/lists/add-row";
import { DueDate } from "./due-date";

export type Filter = "all" | "open" | "done";

type Change =
  | { type: "toggle"; id: string; done: boolean }
  | { type: "add"; item: TodoItem }
  | { type: "due"; id: string; due: string | null }
  | { type: "reorder"; ids: string[] };

// Items shown before the server has saved them; they can't be ticked, dated or deleted yet.
const isDraft = (id: string) => id.startsWith("draft-");

const UNDO_MS = 5000;

function apply(current: TodoItem[], c: Change): TodoItem[] {
  switch (c.type) {
    case "add":
      return [...current, c.item];
    case "toggle":
      return current.map((i) => (i.id === c.id ? { ...i, done: c.done } : i));
    case "due":
      return current.map((i) => (i.id === c.id ? { ...i, due_date: c.due } : i));
    case "reorder": {
      const moved = c.ids.map((id) => current.find((i) => i.id === id)).filter((i): i is TodoItem => !!i);
      return [...moved, ...current.filter((i) => !c.ids.includes(i.id))];
    }
  }
}

/*
  The items of one list. Ticking, adding, dating and reordering are optimistic: the
  screen changes at once and the server catches up. No animation on ticking, because
  people do it all the time.

  Deleting an item, or clearing the completed ones, has an undo instead of a confirm box
  (Gmail and Todoist do the same): the items hide at once and are only deleted on the
  server when the 5-second undo bar goes away. Lists still ask to confirm, as the brief requires.

  Open items can be dragged into a new order: press and drag with a mouse, press and hold
  on a phone, or focus the grip and use Space and the arrow keys.
*/
export function ItemsView({ listId, items, filter }: { listId: string; items: TodoItem[]; filter: Filter }) {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<{ key: string; message: string } | null>(null);
  const pending = useRef<{ ids: string[]; run: () => Promise<void>; timer: ReturnType<typeof setTimeout> } | null>(
    null,
  );

  const visible = useMemo(() => items.filter((i) => !hidden.has(i.id)), [items, hidden]);
  const [shown, change] = useOptimistic(visible, apply);
  const [, startTransition] = useTransition();

  // Sends the waiting delete to the server now.
  const commit = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    void p.run();
  }, []);

  // Leaving the list page within the 5 seconds still deletes.
  useEffect(() => commit, [commit]);

  const later = (ids: string[], message: string, run: () => Promise<void>) => {
    commit(); // a second delete finishes the first one
    setHidden((h) => new Set([...h, ...ids]));
    setToast({ key: ids.join(), message });
    pending.current = {
      ids,
      run,
      timer: setTimeout(() => {
        commit();
        setToast(null);
      }, UNDO_MS),
    };
  };

  const undo = () => {
    const p = pending.current;
    if (!p) return;
    clearTimeout(p.timer);
    pending.current = null;
    setHidden((h) => new Set([...h].filter((id) => !p.ids.includes(id))));
    setToast(null);
  };

  const toggle = (id: string, done: boolean) => {
    if (isDraft(id)) return;
    commit(); // so "Clear completed" never sweeps up an item ticked during its undo time
    startTransition(async () => {
      change({ type: "toggle", id, done });
      await toggleItem(id, done);
    });
  };

  const remove = (id: string) => {
    if (isDraft(id)) return;
    const item = items.find((i) => i.id === id);
    later([id], `Deleted \u201c${item?.text ?? "item"}\u201d`, () => deleteItem(id));
  };

  const setDue = (id: string, due: string | null) => {
    if (isDraft(id)) return;
    startTransition(async () => {
      change({ type: "due", id, due });
      await setDueDate(id, due);
    });
  };

  const open = shown.filter((i) => !i.done);
  const done = shown.filter((i) => i.done);

  const clearDone = () => {
    const ids = done.map((i) => i.id);
    if (ids.length === 0) return;
    later(ids, ids.length === 1 ? "Cleared 1 item" : `Cleared ${ids.length} items`, () => clearCompleted(listId));
  };

  // Adding is optimistic too: the item shows at once and the server catches up.
  const add = useCallback(
    async (prev: ActionState, formData: FormData) => {
      const text = String(formData.get("text") ?? "").trim();
      if (text) {
        change({
          type: "add",
          item: {
            id: `draft-${crypto.randomUUID()}`,
            list_id: listId,
            text,
            done: false,
            due_date: String(formData.get("due_date") ?? "") || null,
            position: Number.MAX_SAFE_INTEGER,
            created_at: "",
          },
        });
      }
      return addItem(listId, prev, formData);
    },
    [listId, change],
  );

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = open.map((i) => i.id);
    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    startTransition(async () => {
      change({ type: "reorder", ids: next });
      await reorderItems(listId, next.filter((id) => !isDraft(id)));
    });
  };

  const rowProps = { onToggle: toggle, onRemove: remove, onDue: setDue };

  return (
    <div className="flex flex-col gap-4">
      {filter !== "done" && (
        <Card className="px-6!">
          <DndContext id={`items-${listId}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={open.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <ul>
                {open.map((item) => (
                  <ItemRow key={item.id} item={item} sortable={open.length > 1} {...rowProps} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          <AddRow label="Add item" name="text" maxLength={500} action={add} dated />
        </Card>
      )}

      {filter !== "open" && done.length > 0 && (
        <Card className="px-6! pt-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-label text-muted">Completed ({done.length})</h2>
            <button
              type="button"
              onClick={clearDone}
              className="-mr-3 h-10 rounded-full px-3 text-label text-muted transition-colors duration-150 hover:bg-tint hover:text-danger"
            >
              Clear completed
            </button>
          </div>
          <ul>
            {done.map((item) => (
              <ItemRow key={item.id} item={item} sortable={false} {...rowProps} />
            ))}
          </ul>
        </Card>
      )}

      {filter === "done" && done.length === 0 && (
        <p className="px-1 text-muted">Nothing done yet. Tick an item and it moves here.</p>
      )}

      {toast && <UndoBar key={toast.key} message={toast.message} onUndo={undo} />}
    </div>
  );
}

function UndoBar({ message, onUndo }: { message: string; onUndo: () => void }) {
  // Floating pill that hugs its content, centred over the list (sidebar excluded on desktop).
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 lg:left-[280px]">
      <div
        role="status"
        className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full border border-toast-line bg-toast py-1.5 pr-1.5 pl-4 text-white shadow-menu transition-[opacity,transform] duration-200 ease-out starting:translate-y-3 starting:opacity-0"
      >
        <Icon icon={Delete02Icon} size={18} className="shrink-0 opacity-70" />
        <p className="min-w-0 truncate text-label">{message}</p>
        <button
          type="button"
          onClick={onUndo}
          className="ml-1 h-10 shrink-0 rounded-full bg-white/12 px-4 text-label font-semibold transition-[transform,background-color] duration-150 ease-out hover:bg-white/20 active:scale-[0.97]"
        >
          Undo
        </button>
      </div>
    </div>
  );
}

function ItemRow({
  item,
  sortable,
  onToggle,
  onRemove,
  onDue,
}: {
  item: TodoItem;
  sortable: boolean;
  onToggle: (id: string, done: boolean) => void;
  onRemove: (id: string) => void;
  onDue: (id: string, due: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, startSaving] = useTransition();
  const cancelled = useRef(false);
  const draggable = sortable && !editing && !isDraft(item.id);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !draggable,
  });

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

  const draft = isDraft(item.id);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onMouseDown={draggable ? (listeners?.onMouseDown as React.MouseEventHandler) : undefined}
      onTouchStart={draggable ? (listeners?.onTouchStart as React.TouchEventHandler) : undefined}
      className={`group relative flex min-h-[52px] items-center gap-1 border-b border-line last:border-b-0 ${
        draggable ? "select-none" : ""
      } ${isDragging ? "z-10 rounded-xl bg-surface shadow-menu" : ""} ${draft ? "opacity-60" : ""}`}
    >
      {draggable && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          onKeyDown={listeners?.onKeyDown as React.KeyboardEventHandler}
          aria-label={`Move ${item.text}`}
          className="absolute top-1/2 -left-[22px] grid h-11 w-4 -translate-y-1/2 cursor-grab place-items-center text-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
        >
          <Icon icon={DragDropVerticalIcon} size={14} />
        </button>
      )}
      <label className="-ml-2.5 grid size-11 shrink-0 cursor-pointer place-items-center self-start mt-1">
        <input
          type="checkbox"
          checked={item.done}
          disabled={draft}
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
      <div className={`min-w-0 flex-1 ${item.due_date ? "pt-3 pb-2" : "py-3.5"}`}>
        <button
          type="button"
          onClick={() => !draft && setEditing(true)}
          className={`block w-full text-left text-body break-words ${
            item.done ? "text-done line-through" : "text-ink"
          }`}
        >
          {item.text}
        </button>
        {item.due_date && (
          <div className="mt-0.5">
            <DueDate due={item.due_date} done={item.done} itemText={item.text} onChange={(d) => onDue(item.id, d)} />
          </div>
        )}
      </div>
      {!item.due_date && !item.done && !draft && (
        <DueDate due={null} done={false} itemText={item.text} onChange={(d) => onDue(item.id, d)} />
      )}
      {/* Always shown, in quiet grey, so a first-time user can find delete without instructions. */}
      <button
        type="button"
        onClick={() => onRemove(item.id)}
        disabled={draft}
        aria-label={`Delete ${item.text}`}
        className="-mr-2.5 grid size-11 shrink-0 place-items-center self-start mt-1 rounded-full text-muted transition-colors duration-150 hover:bg-tint hover:text-danger"
      >
        <Icon icon={Delete02Icon} size={18} />
      </button>
    </li>
  );
}
