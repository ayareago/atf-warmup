/*
  Dev-only stand-in for Supabase and FastAPI, so the screens can be built and
  checked before the real services exist. On only when BOTH are true:
    - running `next dev` (NODE_ENV is "development"; production builds drop this code)
    - DEV_MOCK=1 in web/.env.local
  Data lives in memory and resets when the dev server restarts.
*/
import "server-only";
import type { TodoItem, TodoList } from "@/lib/api";

export const DEV_MOCK = process.env.NODE_ENV === "development" && process.env.DEV_MOCK === "1";

export const mockUser = { id: "dev-user", name: "Ayodeji Areago", email: "you@example.com" };

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

type Store = { lists: Omit<TodoList, "open_count">[]; items: TodoItem[] };
const g = globalThis as unknown as { __devStore?: Store };

function seed(): Store {
  const groceries = { id: id(), name: "Groceries", created_at: now() };
  const work = { id: id(), name: "Work", created_at: now() };
  const trip = { id: id(), name: "Weekend trip", created_at: now() };
  let position = 0;
  const day = (offset: number) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10);
  const item = (list_id: string, text: string, done = false, due_date: string | null = null): TodoItem => ({
    id: id(), list_id, text, done, due_date, position: ++position, created_at: now(),
  });
  return {
    lists: [groceries, work, trip],
    items: [
      item(groceries.id, "Rice", false, day(-1)),
      item(groceries.id, "Tomatoes and peppers"),
      item(groceries.id, "Plantain", false, day(0)),
      item(groceries.id, "Eggs", true),
      item(groceries.id, "Bread", true),
      item(work.id, "Send the warm-up link to ATF", false, day(3)),
      item(work.id, "Book a mentor slot"),
      item(trip.id, "Pack chargers", true),
    ],
  };
}

const store = () => (g.__devStore ??= seed());

const withCount = (l: Omit<TodoList, "open_count">): TodoList => ({
  ...l,
  open_count: store().items.filter((i) => i.list_id === l.id && !i.done).length,
});

class MockError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Same paths and answers as the FastAPI routes in api/app/routers.
export function mockApi(path: string, init: RequestInit): { status: number; body?: unknown } {
  const s = store();
  const method = init.method ?? "GET";
  const body = init.body ? JSON.parse(String(init.body)) : {};
  const notFound = (what: string) => new MockError(404, `${what} not found`);

  let m: RegExpMatchArray | null;
  if (path === "/lists" && method === "GET") return { status: 200, body: s.lists.map(withCount) };
  if (path === "/lists" && method === "POST") {
    const list = { id: id(), name: String(body.name).trim(), created_at: now() };
    s.lists.push(list);
    return { status: 201, body: withCount(list) };
  }
  if ((m = path.match(/^\/lists\/([^/]+)$/))) {
    const list = s.lists.find((l) => l.id === m![1]);
    if (!list) throw notFound("List");
    if (method === "GET") return { status: 200, body: withCount(list) };
    if (method === "PATCH") {
      list.name = String(body.name).trim();
      return { status: 200, body: withCount(list) };
    }
    if (method === "DELETE") {
      s.lists = s.lists.filter((l) => l !== list);
      s.items = s.items.filter((i) => i.list_id !== list.id);
      return { status: 204 };
    }
  }
  if ((m = path.match(/^\/lists\/([^/]+)\/items$/))) {
    const list = s.lists.find((l) => l.id === m![1]);
    if (!list) throw notFound("List");
    if (method === "GET") {
      const items = s.items.filter((i) => i.list_id === list.id).sort((a, b) => a.position - b.position);
      return { status: 200, body: [...items.filter((i) => !i.done), ...items.filter((i) => i.done)] };
    }
    const last = Math.max(0, ...s.items.filter((i) => i.list_id === list.id).map((i) => i.position));
    const item: TodoItem = {
      id: id(), list_id: list.id, text: String(body.text).trim(), done: false,
      due_date: body.due_date ?? null, position: last + 1, created_at: now(),
    };
    s.items.push(item);
    return { status: 201, body: item };
  }
  if ((m = path.match(/^\/lists\/([^/]+)\/items\/order$/))) {
    const list = s.lists.find((l) => l.id === m![1]);
    if (!list) throw notFound("List");
    (body.ids as string[]).forEach((itemId, i) => {
      const item = s.items.find((x) => x.id === itemId && x.list_id === list.id);
      if (item) item.position = i + 1;
    });
    return { status: 204 };
  }
  if ((m = path.match(/^\/lists\/([^/]+)\/items\/done$/))) {
    const list = s.lists.find((l) => l.id === m![1]);
    if (!list) throw notFound("List");
    const before = s.items.length;
    s.items = s.items.filter((i) => !(i.list_id === list.id && i.done));
    return { status: 200, body: { deleted: before - s.items.length } };
  }
  if ((m = path.match(/^\/items\/([^/]+)$/))) {
    const item = s.items.find((i) => i.id === m![1]);
    if (!item) throw notFound("Item");
    if (method === "DELETE") {
      s.items = s.items.filter((i) => i !== item);
      return { status: 204 };
    }
    if (typeof body.text === "string") item.text = body.text.trim();
    if (typeof body.done === "boolean") item.done = body.done;
    if ("due_date" in body) item.due_date = body.due_date;
    return { status: 200, body: item };
  }
  // Sharing isn't simulated: nobody else exists in sample mode.
  if (path === "/invites" && method === "GET") return { status: 200, body: [] };
  if ((m = path.match(/^\/lists\/([^/]+)\/people$/))) {
    if (!s.lists.some((l) => l.id === m![1])) throw notFound("List");
    return {
      status: 200,
      body: {
        role: "owner",
        people: [{ user_id: mockUser.id, name: mockUser.name, email: mockUser.email, role: "owner", is_me: true }],
        invites: [],
      },
    };
  }
  throw new MockError(404, "Not found");
}

export { MockError };
