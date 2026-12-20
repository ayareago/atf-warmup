"use client";

import { Cancel01Icon, Mail01Icon, UserRemove01Icon } from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useOptimistic, useState, useTransition } from "react";
import { cancelInvite, inviteToList, loadPeople, removeMember, type ActionState } from "@/app/(app)/actions";
import type { ListPeople } from "@/lib/api";
import { Avatar, Banner } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";

type Props = { listId: string; listName: string; role: "owner" | "editor"; close: () => void };

type Change = { kind: "invite"; email: string; sent?: boolean } | { kind: "cancel"; id: string } | { kind: "remove"; userId: string };

// Looks like an email address. The server checks again; this only saves a round trip.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// How often an open panel looks for people who accepted or left.
const POLL_MS = 5000;

// Invite rows the server hasn't confirmed yet, and ones it has but the reload hasn't brought.
const DRAFT = "draft-";
const SENT = "sent-";

function applyChange(data: ListPeople | null | undefined, change: Change) {
  if (!data) return data;
  switch (change.kind) {
    case "invite":
      // Already listed (confirmed, or brought by a reload): the draft steps aside.
      if (!change.sent && data.invites.some((i) => i.email === change.email)) return data;
      return {
        ...data,
        invites: [
          ...data.invites.filter((i) => i.email !== change.email),
          { id: (change.sent ? SENT : DRAFT) + change.email, email: change.email, created_at: new Date().toISOString() },
        ],
      };
    case "cancel":
      return { ...data, invites: data.invites.filter((i) => i.id !== change.id) };
    case "remove":
      return { ...data, people: data.people.filter((p) => p.user_id !== change.userId) };
  }
}

/*
  Inside the Share dialog. The owner invites by email and manages people; an editor sees
  who's in the list. The invite never goes out by email: it waits in the other person's app.

  Every change shows at once (the new invite row, a removed person gone) and the server
  answer follows. While the panel is open it checks every few seconds, so someone accepting
  shows up without closing it.
*/
export function SharePanel({ listId, listName, role, close }: Props) {
  const [data, setData] = useState<ListPeople | null>();
  const [shown, apply] = useOptimistic(data, applyChange);
  const [error, setError] = useState<string>();
  // The person whose row is asking "Remove?", so nobody is removed by one stray tap.
  const [confirming, setConfirming] = useState<string>();
  const [fieldError, setFieldError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const [justSent, setJustSent] = useState<string>();
  const [busy, startTransition] = useTransition();

  const reload = useCallback(
    () =>
      loadPeople(listId).then((fresh) => {
        setData(fresh);
        setError(fresh === null ? "Couldn't load the people in this list." : undefined);
      }),
    [listId],
  );

  useEffect(() => {
    reload();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const isOwner = (data?.role ?? role) === "owner";

  const invite = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements.namedItem("email") as HTMLInputElement;
    const email = input.value.trim().toLowerCase();
    setSentTo(undefined);
    if (!email || !EMAIL.test(email)) {
      setFieldError(email ? "Check the email address." : "Enter their email address.");
      return;
    }
    setFieldError(undefined);
    setJustSent(undefined);
    input.value = ""; // ready for the next address straight away

    startTransition(async () => {
      apply({ kind: "invite", email });
      const body = new FormData();
      body.set("email", email);
      const result = await inviteToList(listId, {}, body);
      if (result.error) {
        setFieldError(result.error);
        if (!input.value) input.value = email; // give it back to fix
        reload();
      } else {
        // Confirmed: keep the row as "Invited" and fetch the real one in the background.
        setData((d) => applyChange(d, { kind: "invite", email, sent: true }));
        setSentTo(email);
        setJustSent(email);
        reload();
      }
    });
  };

  const run = (change: Change, fn: () => Promise<ActionState>) => {
    setSentTo(undefined);
    startTransition(async () => {
      apply(change);
      const result = await fn();
      await reload();
      if (result.error) setError(result.error);
    });
  };

  // Rows rise in as they arrive; an invite glows green once the server has confirmed it.
  const rowIn = "transition-[opacity,transform] duration-200 ease-out-strong starting:translate-y-1 starting:opacity-0";

  return (
    <div className="flex flex-col gap-5">
      <h2 id={`share-${listId}`} className="text-title-section break-words">
        {isOwner ? `Share ${listName}` : `People in ${listName}`}
      </h2>

      {isOwner && (
        <form onSubmit={invite} noValidate className="flex flex-col gap-3">
          <Field
            label="Email address"
            name="email"
            type="email"
            autoComplete="off"
            inputMode="email"
            maxLength={254}
            error={fieldError}
            success={sentTo ? `Invite sent to ${sentTo}` : undefined}
            onChange={() => fieldError && setFieldError(undefined)}
          />
          <Button type="submit" variant="secondary" className="text-accent!">
            Invite
          </Button>
        </form>
      )}

      {error && <Banner>{error}</Banner>}

      <ul className="-mx-2 flex flex-col" aria-busy={data === undefined || busy}>
        {data === undefined && (
          <li className="mx-2 h-[52px] animate-pulse rounded-2xl bg-tint" aria-hidden="true" />
        )}
        {shown?.people.map((p) => {
          const asking = confirming === p.user_id;
          return (
            <li key={p.user_id} className={`flex min-h-[52px] items-center gap-3 rounded-2xl px-2 py-1.5 ${rowIn}`}>
              <Avatar name={p.name} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-label text-ink">
                  {asking ? `Remove ${p.name}?` : p.name}
                  {p.is_me && <span className="text-muted"> (you)</span>}
                </p>
                {p.email && !p.is_me && <p className="truncate text-caption text-muted">{p.email}</p>}
              </div>
              {p.role === "owner" ? (
                <span className="text-caption text-muted">Owner</span>
              ) : (
                isOwner &&
                (asking ? (
                  <div className="flex shrink-0 items-center gap-1 transition-[opacity,transform] duration-150 ease-out-strong starting:scale-[0.97] starting:opacity-0">
                    <button
                      type="button"
                      autoFocus
                      onClick={() => setConfirming(undefined)}
                      className="h-11 rounded-full px-3 text-label text-ink transition-transform duration-150 ease-out hover:bg-tint active:scale-[0.97]"
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirming(undefined);
                        run({ kind: "remove", userId: p.user_id }, () => removeMember(listId, p.user_id));
                      }}
                      className="h-11 rounded-full bg-danger px-4 text-label text-on-danger transition-transform duration-150 ease-out active:scale-[0.97]"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirming(p.user_id)}
                    aria-label={`Remove ${p.name}`}
                    className="grid size-11 place-items-center rounded-full text-muted transition-transform duration-150 ease-out hover:bg-tint hover:text-danger active:scale-[0.94]"
                  >
                    <Icon icon={UserRemove01Icon} size={20} />
                  </button>
                ))
              )}
            </li>
          );
        })}
        {shown?.invites.map((inv) => {
          const draft = inv.id.startsWith(DRAFT);
          const unconfirmed = draft || inv.id.startsWith(SENT);
          return (
            // Keyed by email, so the row stays put when the real invite replaces the draft.
            <li
              key={`invite-${inv.email}`}
              className={`flex min-h-[52px] items-center gap-3 rounded-2xl px-2 py-1.5 ${rowIn} ${
                inv.email === justSent ? "animate-[settle-success_1.6s_ease-out]" : ""
              }`}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-muted">
                <Icon icon={Mail01Icon} size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-label text-ink">{inv.email}</p>
                <p className="text-caption text-muted">{draft ? "Sending…" : "Invited"}</p>
              </div>
              <button
                type="button"
                onClick={() => run({ kind: "cancel", id: inv.id }, () => cancelInvite(listId, inv.id))}
                disabled={unconfirmed}
                aria-label={`Cancel the invite to ${inv.email}`}
                className="grid size-11 place-items-center rounded-full text-muted transition-transform duration-150 ease-out hover:bg-tint hover:text-ink active:scale-[0.94] disabled:opacity-40"
              >
                <Icon icon={Cancel01Icon} size={20} />
              </button>
            </li>
          );
        })}
      </ul>

      <Button variant="secondary" onClick={close}>
        Done
      </Button>
    </div>
  );
}
