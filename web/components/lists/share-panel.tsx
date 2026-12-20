"use client";

import { Cancel01Icon, Mail01Icon, UserRemove01Icon } from "@hugeicons/core-free-icons";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  cancelInvite,
  inviteToList,
  loadPeople,
  removeMember,
  type ActionState,
} from "@/app/(app)/actions";
import type { ListPeople } from "@/lib/api";
import { Avatar, Banner } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";

type Props = { listId: string; listName: string; role: "owner" | "editor"; close: () => void };

/*
  Inside the Share dialog. The owner invites by email and manages people; an editor sees
  who's in the list. The invite never goes out by email: it waits in the other person's app.
  Loaded fresh each time the dialog opens, and again after every change.
*/
export function SharePanel({ listId, listName, role, close }: Props) {
  const [data, setData] = useState<ListPeople | null>();
  const [error, setError] = useState<string>();
  const [busy, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const reload = useCallback(() => {
    loadPeople(listId).then((d) => {
      setData(d);
      if (d === null) setError("Couldn't load the people in this list.");
    });
  }, [listId]);
  useEffect(reload, [reload]);

  const invite = useMemo(() => inviteToList.bind(null, listId), [listId]);
  const [state, action, sending] = useActionState<ActionState, FormData>(invite, {});
  const [sentTo, setSentTo] = useState<string>();
  useEffect(() => {
    if (!state.ok) return;
    formRef.current?.reset();
    reload();
  }, [state, reload]);

  const isOwner = (data?.role ?? role) === "owner";
  const run = (fn: () => Promise<ActionState>) => {
    setSentTo(undefined);
    startTransition(async () => {
      setError(undefined);
      const result = await fn();
      if (result.error) setError(result.error);
      reload();
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <h2 id={`share-${listId}`} className="text-title-section break-words">
        {isOwner ? `Share ${listName}` : `People in ${listName}`}
      </h2>

      {isOwner && (
        <form
          ref={formRef}
          action={(fd) => {
            setSentTo(String(fd.get("email") ?? "").trim());
            action(fd);
          }}
          noValidate
          className="flex flex-col gap-3"
        >
          <Field
            label="Email address"
            name="email"
            type="email"
            autoComplete="off"
            inputMode="email"
            maxLength={254}
            error={state.error}
            hint={state.ok && sentTo ? `Invite sent to ${sentTo}` : undefined}
          />
          <Button type="submit" variant="secondary" className="text-accent!" disabled={sending}>
            {sending ? "Sending…" : "Invite"}
          </Button>
        </form>
      )}

      {error && <Banner>{error}</Banner>}

      <ul className="-mx-2 flex flex-col" aria-busy={data === undefined || busy}>
        {data === undefined && (
          <li className="mx-2 h-[52px] animate-pulse rounded-2xl bg-tint" aria-hidden="true" />
        )}
        {data?.people.map((p) => (
          <li key={p.user_id} className="flex min-h-[52px] items-center gap-3 rounded-2xl px-2 py-1.5">
            <Avatar name={p.name} size={32} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-label text-ink">
                {p.name}
                {p.is_me && <span className="text-muted"> (you)</span>}
              </p>
              {p.email && !p.is_me && <p className="truncate text-caption text-muted">{p.email}</p>}
            </div>
            {p.role === "owner" ? (
              <span className="text-caption text-muted">Owner</span>
            ) : (
              isOwner && (
                <button
                  type="button"
                  onClick={() => run(() => removeMember(listId, p.user_id))}
                  disabled={busy}
                  aria-label={`Remove ${p.name}`}
                  className="grid size-11 place-items-center rounded-full text-muted hover:bg-tint hover:text-danger"
                >
                  <Icon icon={UserRemove01Icon} size={20} />
                </button>
              )
            )}
          </li>
        ))}
        {data?.invites.map((inv) => (
          <li key={inv.id} className="flex min-h-[52px] items-center gap-3 rounded-2xl px-2 py-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-muted">
              <Icon icon={Mail01Icon} size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-label text-ink">{inv.email}</p>
              <p className="text-caption text-muted">Invited</p>
            </div>
            <button
              type="button"
              onClick={() => run(() => cancelInvite(listId, inv.id))}
              disabled={busy}
              aria-label={`Cancel the invite to ${inv.email}`}
              className="grid size-11 place-items-center rounded-full text-muted hover:bg-tint hover:text-ink"
            >
              <Icon icon={Cancel01Icon} size={20} />
            </button>
          </li>
        ))}
      </ul>

      <Button variant="secondary" onClick={close}>
        Done
      </Button>
    </div>
  );
}
