"use client";

import { useState, useTransition } from "react";
import { acceptInvite, declineInvite } from "@/app/(app)/actions";
import type { InviteForMe } from "@/lib/api";
import { Avatar, Banner } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";

// "Shared with you": lists other people invited you to. Nothing joins your lists until you accept.
export function Invites({ invites }: { invites: InviteForMe[] }) {
  if (invites.length === 0) return null;
  return (
    <section aria-labelledby="invites-heading" className="flex flex-col gap-2.5">
      <h2 id="invites-heading" className="px-1 text-label text-muted">
        Shared with you
      </h2>
      <ul className="flex flex-col gap-2.5">
        {invites.map((inv) => (
          <InviteCard key={inv.id} invite={inv} />
        ))}
      </ul>
    </section>
  );
}

function InviteCard({ invite }: { invite: InviteForMe }) {
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<"accept" | "decline">();
  const [error, setError] = useState<string>();

  const answer = (which: "accept" | "decline") => {
    setChoice(which);
    setError(undefined);
    startTransition(async () => {
      const result = which === "accept" ? await acceptInvite(invite.id) : await declineInvite(invite.id);
      if (result?.error) setError(result.error);
    });
  };

  return (
    <li className="flex flex-col gap-4 rounded-[20px] bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <Avatar name={invite.invited_by_name} />
        <p className="min-w-0 text-body text-ink">
          <span className="font-semibold">{invite.invited_by_name}</span> invited you to{" "}
          <span className="font-semibold break-words">{invite.list_name}</span>
        </p>
      </div>
      {error && <Banner>{error}</Banner>}
      <div className="flex gap-3">
        <Button variant="secondary" className="h-12 flex-1" disabled={pending} onClick={() => answer("decline")}>
          {pending && choice === "decline" ? "Declining…" : "Decline"}
        </Button>
        <Button
          variant="secondary"
          className="h-12 flex-1 text-accent!"
          disabled={pending}
          onClick={() => answer("accept")}
        >
          {pending && choice === "accept" ? "Joining…" : "Accept"}
        </Button>
      </div>
    </li>
  );
}
