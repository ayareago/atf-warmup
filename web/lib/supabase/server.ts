// Server client. Pattern from Supabase's "Bootstrap Next.js v16 app with Supabase Auth" prompt.
// Only getAll/setAll cookie methods: the older get/set/remove API breaks sessions.
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  // Supabase reads the clock (Date.now) when it checks the session. With partial
  // prefetching on, cookies() can resolve during an early render, and a clock read
  // there is an error ("blocking-prerender-current-time"): it broke a teammate's first
  // page after sign-up on 20 Dec. io() makes everything after it run at request time.
  await io();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component. Safe to ignore: proxy.ts refreshes sessions.
          }
        },
      },
    },
  );
}
