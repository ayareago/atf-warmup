import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { api, ApiError, type TodoItem } from "@/lib/api";

// Placeholder structure: real layout comes from the Figma screens "5 One list" and "7 Desktop".
export default function ListPage({ params }: PageProps<"/lists/[id]">) {
  return (
    <main>
      <Link href="/lists">All lists</Link>
      <Suspense fallback={<p>Loading items…</p>}>
        <Items params={params} />
      </Suspense>
    </main>
  );
}

async function Items({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let items: TodoItem[];
  try {
    items = await api<TodoItem[]>(`/lists/${id}/items`);
  } catch (e) {
    // Another user's list (or a made-up id) gets the same 404 page.
    if (e instanceof ApiError && (e.status === 404 || e.status === 422)) notFound();
    throw e;
  }
  if (items.length === 0) return <p>Nothing here yet.</p>;
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          <input type="checkbox" defaultChecked={item.done} aria-label={item.text} disabled />
          {item.done ? <s>{item.text}</s> : item.text}
        </li>
      ))}
    </ul>
  );
}
