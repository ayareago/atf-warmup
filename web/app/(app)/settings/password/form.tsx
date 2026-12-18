"use client";

import Link from "next/link";
import { useActionState } from "react";
import { changePassword, type ActionState } from "@/app/(app)/actions";
import { Banner } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(changePassword, {});

  if (state.ok) {
    return (
      <div className="flex flex-col gap-4">
        <p role="status" className="rounded-[14px] bg-accent-soft px-4 py-3 text-label text-accent">
          Password changed.
        </p>
        <Link href="/settings" className="text-label text-accent">
          Back to settings
        </Link>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="flex flex-col gap-6">
      {state.error && <Banner>{state.error}</Banner>}
      <div className="flex flex-col gap-3">
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
        />
        <Field label="Confirm new password" name="confirm" type="password" autoComplete="new-password" />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
