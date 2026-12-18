"use client";

import { useActionState, useState } from "react";
import { createList, type ActionState } from "@/app/(app)/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

// First visit: one orange button. Tapping it asks for a name, then opens the new list.
export function EmptyLists() {
  const [naming, setNaming] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(createList, {});

  return (
    <div className="flex flex-col gap-4 pt-6">
      <h2 className="text-title-section">No lists yet</h2>
      {naming ? (
        <form action={action} noValidate className="flex flex-col gap-4">
          <Field label="List name" name="name" maxLength={100} autoFocus error={state.error} />
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create list"}
          </Button>
        </form>
      ) : (
        <Button onClick={() => setNaming(true)}>Create a list</Button>
      )}
    </div>
  );
}
