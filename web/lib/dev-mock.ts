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
  const item = (list_id: string, text: string, done = false): TodoItem => ({
    id: id(), list_id, text, done, created_at: now(),
  });
  return {
    lists: [groceries, work, trip],
    items: [
      item(groceries.id, "Rice"),
      item(groceries.id, "Tomatoes and peppers"),
      item(groceries.id, "Plantain"),
      item(groceries.id, "Eggs", true),
      item(groceries.id, "Bread", true),
      item(work.id, "Send the warm-up link to ATF"),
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
      const items = s.items.filter((i) => i.list_id === list.id);
      return { status: 200, body: [...items.filter((i) => !i.done), ...items.filter((i) => i.done)] };
    }
    const item: TodoItem = { id: id(), list_id: list.id, text: String(body.text).trim(), done: false, created_at: now() };
    s.items.push(item);
    return { status: 201, body: item };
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
    return { status: 200, body: item };
  }
  throw new MockError(404, "Not found");
}

export { MockError };
