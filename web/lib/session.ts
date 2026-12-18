// The signed-in user, read once per request (React cache) and shared by the layout and pages.
import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { DEV_MOCK, mockUser } from "@/lib/dev-mock";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = { id: string; name: string; email: string };

export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  if (DEV_MOCK) return mockUser;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const meta = user.user_metadata ?? {};
  const name =
    String(meta.full_name ?? meta.name ?? "").trim() || user.email?.split("@")[0] || "You";
  return { id: user.id, name, email: user.email ?? "" };
});
