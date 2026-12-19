"use client";

import { Delete02Icon, MoreHorizontalIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { deleteList, renameList, type ActionState } from "@/app/(app)/actions";
import { Banner } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";

// itemCount is known on the list page; on the overview we only know open items, so it is left out.
type Props = { id: string; name: string; itemCount?: number };

const dialogClass =
  "m-auto w-[min(342px,calc(100%-48px))] rounded-[28px] bg-surface p-6 text-ink shadow-menu transition-[opacity,transform] duration-200 ease-out starting:scale-[0.97] starting:opacity-0";

// The "⋯" menu for a list: rename it or delete it.
export function ListMenu({ id, name, itemCount }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const renameRef = useRef<HTMLDialogElement>(null);
  const deleteRef = useRef<HTMLDialogElement>(null);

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

  const openDialog = (ref: React.RefObject<HTMLDialogElement | null>) => {
    setOpen(false);
    ref.current?.showModal();
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Options for ${name}`}
        aria-expanded={open}
        aria-haspopup="menu"
        className="grid size-11 place-items-center rounded-full border border-line bg-surface text-ink hover:bg-tint"
      >
        <Icon icon={MoreHorizontalIcon} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-30 mt-1 w-[200px] origin-top-right rounded-2xl border border-line bg-surface p-1.5 shadow-menu transition-[opacity,transform] duration-200 ease-out starting:scale-[0.97] starting:opacity-0"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => openDialog(renameRef)}
            className="flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-label text-ink hover:bg-tint"
          >
            <Icon icon={PencilEdit02Icon} />
            Rename list
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => openDialog(deleteRef)}
            className="flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-label text-danger hover:bg-tint"
          >
            <Icon icon={Delete02Icon} />
            Delete list
          </button>
        </div>
      )}

      <dialog ref={renameRef} aria-labelledby={`rename-${id}`} className={dialogClass}>
        <RenameForm id={id} name={name} close={() => renameRef.current?.close()} />
      </dialog>

      <dialog ref={deleteRef} aria-labelledby={`delete-${id}`} className={dialogClass}>
        <DeleteConfirm id={id} name={name} itemCount={itemCount} close={() => deleteRef.current?.close()} />
      </dialog>
    </div>
  );
}

function RenameForm({ id, name, close }: { id: string; name: string; close: () => void }) {
  const rename = useMemo(() => renameList.bind(null, id), [id]);
  const [state, action, pending] = useActionState<ActionState, FormData>(rename, {});
  useEffect(() => {
    if (state.ok) close();
  }, [state, close]);

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <h2 id={`rename-${id}`} className="text-title-section">
        Rename list
      </h2>
      <Field label="List name" name="name" defaultValue={name} maxLength={100} error={state.error} />
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" variant="secondary" className="flex-1 text-accent!" disabled={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}

function DeleteConfirm({
  id,
  name,
  itemCount,
  close,
}: {
  id: string;
  name: string;
  itemCount?: number;
  close: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const what =
    itemCount === undefined
      ? "the list and everything in it"
      : itemCount === 0
        ? "the list"
        : itemCount === 1
          ? "the list and its 1 item"
          : `the list and its ${itemCount} items`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h2 id={`delete-${id}`} className="text-title-section">
          Delete {name}?
        </h2>
        <p className="text-muted">
          This deletes {what}. You can&apos;t undo it.
        </p>
      </div>
      {error && <Banner>{error}</Banner>}
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={close} autoFocus>
          Cancel
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await deleteList(id);
              if (result?.error) setError(result.error);
            })
          }
        >
          {pending ? "Deleting…" : "Delete"}
        </Button>
      </div>
    </div>
  );
}
