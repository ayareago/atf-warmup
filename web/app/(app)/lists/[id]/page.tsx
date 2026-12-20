import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ItemsView, type Filter } from "@/components/items/items-view";
import { ListMenu } from "@/components/lists/list-menu";
import { SharedNote } from "@/components/lists/shared-note";
import { BackLink } from "@/components/ui/bits";
import { getItems, getList } from "@/lib/data";

export async function generateMetadata({ params }: PageProps<"/lists/[id]">): Promise<Metadata> {
  const { id } = await params;
  const list = await getList(id);
  return { title: list.name };
}

export default function ListPage({ params, searchParams }: PageProps<"/lists/[id]">) {
  return (
    <>
      <div className="lg:hidden">
        <BackLink href="/lists">Lists</BackLink>
      </div>
      <Suspense fallback={<ListSkeleton />}>
        <ListContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ListContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const show = (await searchParams).show;
  const filter: Filter = show === "open" || show === "done" ? show : "all";
  const [list, items] = await Promise.all([getList(id), getItems(id)]);

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-title-page break-words">{list.name}</h1>
          <p className="flex flex-wrap items-center gap-x-3 text-label text-muted">
            <span>
              {items.length === 0
                ? "Nothing here yet"
                : list.open_count === 0
                  ? "All done"
                  : `${list.open_count} open`}
            </span>
            <SharedNote list={list} className="text-label!" />
          </p>
        </div>
        <ListMenu
          id={list.id}
          name={list.name}
          itemCount={items.length}
          role={list.role}
          ownerName={list.owner_name}
          memberCount={list.member_count}
        />
      </div>
      {items.length > 0 && <FilterTabs id={list.id} filter={filter} />}
      <ItemsView listId={list.id} items={items} filter={filter} />
    </>
  );
}

// All / Open / Done. Links, so the choice survives a refresh and the back button.
function FilterTabs({ id, filter }: { id: string; filter: Filter }) {
  const tabs: { key: Filter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "open", label: "Open" },
    { key: "done", label: "Done" },
  ];
  return (
    <nav aria-label="Filter items" className="flex self-start rounded-full border border-glass-line bg-glass p-1">
      {tabs.map((t) => {
        const active = t.key === filter;
        return (
          <Link
            key={t.key}
            href={t.key === "all" ? `/lists/${id}` : `/lists/${id}?show=${t.key}`}
            aria-current={active ? "page" : undefined}
            scroll={false}
            className={`rounded-full px-4 py-2 text-label ${
              active ? "bg-accent text-on-accent" : "text-muted hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      <div className="h-[58px] w-48 animate-pulse rounded-xl bg-surface/70" />
      <div className="h-[220px] animate-pulse rounded-3xl bg-surface/70" />
    </div>
  );
}
