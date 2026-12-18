import Link from "next/link";
import { Suspense } from "react";
import { logOut } from "../(auth)/actions";
import { api, type TodoList } from "@/lib/api";

// Placeholder structure: real layout comes from the Figma screens "4 Your lists" and "6 Delete list".
export default function ListsPage() {
  return (
    <main>
      <h1>Your lists</h1>
      <form action={logOut}>
        <button type="submit">Log out</button>
      </form>
      <Suspense fallback={<p>Loading your lists…</p>}>
        <Lists />
      </Suspense>
    </main>
  );
}

async function Lists() {
  const lists = await api<TodoList[]>("/lists");
  if (lists.length === 0) return <p>No lists yet.</p>;
  return (
    <ul>
      {lists.map((list) => (
        <li key={list.id}>
          <Link href={`/lists/${list.id}`}>{list.name}</Link> ({list.open_count} open)
        </li>
      ))}
    </ul>
  );
}
