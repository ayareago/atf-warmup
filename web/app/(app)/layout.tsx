import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { ProfileMenu } from "@/components/app/profile-menu";
import { HomeLink, SidebarHome, SidebarInvites, SidebarNav } from "@/components/app/sidebar-nav";
import { AddRow } from "@/components/lists/add-row";
import { getInvites, getLists } from "@/lib/data";
import { getCurrentUser } from "@/lib/session";
import { createList } from "./actions";

/*
  Signed-in area. Desktop (1024px and up) gets a Todoist-style sidebar:
  your name and menu at the top, then your lists, then "New list".
  Phones get one screen at a time, with the menu on the lists screen.
*/
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <LiveRefresh />
      {/* Only the lists scroll, so the account menu can open over them without being cut off. */}
      <aside className="sticky top-0 z-20 hidden h-screen w-[280px] shrink-0 flex-col gap-1 border-r border-line bg-page pt-4 lg:flex">
        <div className="relative z-10 px-3">
          <Suspense fallback={<div className="h-11" />}>
            <SidebarUser />
          </Suspense>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 pb-5">
          <Suspense fallback={<HomeLink />}>
            <SidebarHome />
          </Suspense>
          <Suspense fallback={null}>
            <SidebarInviteCount />
          </Suspense>
          <Suspense fallback={null}>
            <SidebarLists />
          </Suspense>
          <div className="px-2">
            <AddRow label="New list" name="name" maxLength={100} action={createList} />
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 bg-page-gradient bg-no-repeat">
        <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5 px-6 pt-14 pb-10">{children}</div>
      </main>
    </div>
  );
}

async function SidebarUser() {
  const user = await getCurrentUser();
  return <ProfileMenu name={user.name} email={user.email} />;
}

async function SidebarInviteCount() {
  return <SidebarInvites count={(await getInvites()).length} />;
}

async function SidebarLists() {
  const lists = await getLists();
  return <SidebarNav lists={lists} />;
}
