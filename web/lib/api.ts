// Calls the FastAPI back end from the server, passing the user's Supabase access token.
// FastAPI verifies the token itself (JWKS), so the browser never talks to the API directly.
import "server-only";
import { DEV_MOCK, MockError, mockApi } from "@/lib/dev-mock";
import { createClient } from "@/lib/supabase/server";

export type TodoList = {
  id: string;
  name: string;
  created_at: string;
  open_count: number;
  /** Sharing: your role, the owner's name when the list isn't yours, people besides the owner. */
  role?: "owner" | "editor";
  owner_name?: string | null;
  member_count?: number;
};

export type Person = {
  user_id: string;
  name: string;
  /** Shown to the owner only (and your own to you). */
  email: string | null;
  role: "owner" | "editor";
  is_me: boolean;
};
export type PendingInvite = { id: string; email: string; created_at: string };
export type ListPeople = { role: "owner" | "editor"; people: Person[]; invites: PendingInvite[] };
export type InviteForMe = {
  id: string;
  list_id: string;
  list_name: string;
  invited_by_name: string;
  created_at: string;
};
export type TodoItem = {
  id: string;
  list_id: string;
  text: string;
  done: boolean;
  /** "YYYY-MM-DD", or null when the item has no due date. */
  due_date: string | null;
  position: number;
  created_at: string;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (DEV_MOCK) {
    try {
      return mockApi(path, init).body as T;
    } catch (e) {
      if (e instanceof MockError) throw new ApiError(e.status, e.message);
      throw e;
    }
  }

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new ApiError(401, "Not signed in");

  // On Vercel, API_URL is set by the service binding in vercel.json; locally it's in .env.local.
  const base = (process.env.API_URL ?? "").replace(/\/+$/, "");
  const res = await fetch(`${base}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
      ...init.headers,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, typeof body.detail === "string" ? body.detail : "Request failed");
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
