"use client";

import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { useActionState, useState } from "react";
import { updateName, type ActionState } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";

// Tap your name to change it, right there in the row.
export function NameRow({ name }: { name: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, formData) => {
    const result = await updateName(prev, formData);
    if (result.ok) setEditing(false);
    return result;
  }, {});

  if (editing) {
    return (
      <form action={action} noValidate className="flex flex-col gap-4 p-4">
        <Field label="Name" name="name" defaultValue={name} autoFocus maxLength={80} error={state.error} />
        <div className="flex gap-3">
          <Button variant="secondary" className="h-12 flex-1" onClick={() => setEditing(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="secondary" className="h-12 flex-1 text-accent!" disabled={pending}>
            Save
          </Button>
        </div>
      </form>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="flex h-14 w-full items-center gap-3 px-4 text-left"
    >
      <span className="flex-1 text-ink">Name</span>
      <span className="truncate text-muted">{name}</span>
      <Icon icon={ArrowRight01Icon} size={18} className="text-muted" />
    </button>
  );
}
