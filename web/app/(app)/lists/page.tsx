import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProfileMenu } from "@/components/app/profile-menu";
import { AddRow } from "@/components/lists/add-row";
import { ListMenu } from "@/components/lists/list-menu";
import { EmptyLists } from "@/components/lists/empty-lists";
import { Greeting } from "@/components/lists/greeting";
import { Invites } from "@/components/lists/invites";
import { SharedNote } from "@/components/lists/shared-note";
import { getInvites, getLists } from "@/lib/data";
import { getCurrentUser } from "@/lib/session";
import { createList } from "../actions";

export const metadata: Metadata = { title: "Your lists" };

export default function ListsPage() {
  return (
    <>
      {/* On desktop the sidebar already has the account menu. */}
      <div className="lg:hidden">
        <Suspense fallback={<div className="h-11" />}>
          <PhoneProfile />
        </Suspense>
      </div>
      <Suspense fallback={<div className="h-[34px]" />}>
        <Hello />
      </Suspense>
      <Suspense fallback={null}>
        <PendingInvites />
      </Suspense>
      <Suspense fallback={<ListsSkeleton />}>
        <Lists />
      </Suspense>
    </>
  );
}

async function PendingInvites() {
  return <Invites invites={await getInvites()} />;
}

async function PhoneProfile() {
  const user = await getCurrentUser();
  return <ProfileMenu name={user.name} email={user.email} />;
}

async function Hello() {
  const user = await getCurrentUser();
  return <Greeting name={user.name} />;
}

async function Lists() {
  const lists = await getLists();

  if (lists.length === 0) return <EmptyLists />;

  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="px-1 text-label text-muted">Your lists</h2>
      <ul className="flex flex-col gap-2.5">
        {lists.map((list) => (
          <li key={list.id} className="flex items-center gap-2 rounded-[20px] bg-surface py-1.5 pr-3 pl-1 shadow-card">
            <Link href={`/lists/${list.id}`} className="min-w-0 flex-1 rounded-2xl px-3.5 py-2.5">
              <span className="block truncate text-body font-semibold text-ink">{list.name}</span>
              <span className="flex flex-wrap items-center gap-x-3">
                <span className="text-caption text-muted">
                  {list.open_count === 0 ? "All done" : `${list.open_count} open`}
                </span>
                <SharedNote list={list} />
              </span>
            </Link>
            <ListMenu
              id={list.id}
              name={list.name}
              role={list.role}
              ownerName={list.owner_name}
              memberCount={list.member_count}
            />
          </li>
        ))}
      </ul>
      <AddRow label="New list" name="name" maxLength={100} action={createList} />
    </div>
  );
}

function ListsSkeleton() {
  return (
    <div className="flex flex-col gap-2.5" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[71px] animate-pulse rounded-[20px] bg-surface/70" />
      ))}
    </div>
  );
}
