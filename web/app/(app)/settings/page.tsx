import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { logOut } from "@/app/(auth)/actions";
import { NameRow } from "@/components/settings/name-row";
import { ThemeSwitch } from "@/components/settings/theme-switch";
import { BackLink } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <BackLink href="/lists">Lists</BackLink>
      <h1 className="text-title-page">Settings</h1>
      <section className="flex flex-col gap-2">
        <h2 className="text-label text-muted">Account</h2>
        <div className="divide-y divide-line rounded-[20px] bg-surface shadow-card">
          <Suspense fallback={<div className="h-[168px]" />}>
            <AccountRows />
          </Suspense>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-label text-muted">Appearance</h2>
        <ThemeSwitch />
      </section>
      <form action={logOut}>
        <Button type="submit" variant="secondary" className="w-full">
          Log out
        </Button>
      </form>
    </>
  );
}

async function AccountRows() {
  const user = await getCurrentUser();
  return (
    <>
      <NameRow name={user.name} />
      <div className="flex h-14 items-center gap-3 px-4">
        <span className="flex-1 text-ink">Email</span>
        <span className="truncate text-muted">{user.email}</span>
      </div>
      <Link href="/settings/password" className="flex h-14 items-center gap-3 px-4">
        <span className="flex-1 text-ink">Password</span>
        <span className="text-accent">Change</span>
        <Icon icon={ArrowRight01Icon} size={18} className="text-muted" />
      </Link>
    </>
  );
}
