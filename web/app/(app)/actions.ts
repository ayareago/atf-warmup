"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ApiError, type ListPeople, type TodoList } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { error?: string; ok?: boolean };

// Lists and items aren't cached, so this just re-renders the open page and the sidebar.
const refreshAll = () => revalidatePath("/", "layout");

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

function checkName(name: string) {
  if (!name) return "Give the list a name.";
  if (name.length > 100) return "Keep it under 100 characters.";
}

// The database refuses new lists or items past a cap (409) or too many at once (429);
// its message says which, so show that instead of "Try again".
function limitMessage(e: unknown) {
  if (e instanceof ApiError && (e.status === 409 || e.status === 429)) return e.message;
}

function checkItem(value: string) {
  if (!value) return "Type something first.";
  if (value.length > 500) return "Keep it under 500 characters.";
}

export async function createList(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = text(formData, "name");
  const error = checkName(name);
  if (error) return { error };

  let list: TodoList;
  try {
    list = await api<TodoList>("/lists", { method: "POST", body: JSON.stringify({ name }) });
  } catch (e) {
    return { error: limitMessage(e) ?? "Couldn't create the list. Try again." };
  }
  refreshAll();
  redirect(`/lists/${list.id}`);
}

export async function renameList(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const name = text(formData, "name");
  const error = checkName(name);
  if (error) return { error };
  try {
    await api(`/lists/${id}`, { method: "PATCH", body: JSON.stringify({ name }) });
  } catch {
    return { error: "Couldn't rename the list. Try again." };
  }
  refreshAll();
  return { ok: true };
}

export async function deleteList(id: string): Promise<ActionState> {
  try {
    await api(`/lists/${id}`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) {
      return { error: "Couldn't delete the list. Try again." };
    }
  }
  refreshAll();
  redirect("/lists");
}

export async function addItem(
  listId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const value = text(formData, "text");
  const error = checkItem(value);
  if (error) return { error };
  // Optional due date picked while adding; anything that isn't a plain date is ignored.
  const due = text(formData, "due_date");
  const body = /^\d{4}-\d{2}-\d{2}$/.test(due) ? { text: value, due_date: due } : { text: value };
  try {
    await api(`/lists/${listId}/items`, { method: "POST", body: JSON.stringify(body) });
  } catch (e) {
    return { error: limitMessage(e) ?? "Couldn't add that. Try again." };
  }
  refreshAll();
  return { ok: true };
}

export async function toggleItem(id: string, done: boolean): Promise<void> {
  await api(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ done }) });
  refreshAll();
}

export async function editItem(id: string, value: string): Promise<ActionState> {
  const trimmed = value.trim();
  const error = checkItem(trimmed);
  if (error) return { error };
  try {
    await api(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ text: trimmed }) });
  } catch {
    return { error: "Couldn't save that. Try again." };
  }
  refreshAll();
  return { ok: true };
}

export async function deleteItem(id: string): Promise<void> {
  await api(`/items/${id}`, { method: "DELETE" });
  refreshAll();
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Sets or removes an item's due date ("YYYY-MM-DD" or null). */
export async function setDueDate(id: string, due: string | null): Promise<void> {
  if (due !== null && !DATE.test(due)) return;
  await api(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ due_date: due }) });
  refreshAll();
}

/** Saves a new order after a drag: the ids of the list's open items, top to bottom. */
export async function reorderItems(listId: string, ids: string[]): Promise<void> {
  await api(`/lists/${listId}/items/order`, { method: "PUT", body: JSON.stringify({ ids }) });
  refreshAll();
}

/** Deletes every done item in a list. */
export async function clearCompleted(listId: string): Promise<void> {
  await api(`/lists/${listId}/items/done`, { method: "DELETE" });
  refreshAll();
}

export async function updateName(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = text(formData, "name");
  if (!name) return { error: "Enter your name." };
  if (name.length > 80) return { error: "Keep it under 80 characters." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { full_name: name } });
  if (error) return { error: "Couldn't save your name. Try again." };
  refreshAll();
  return { ok: true };
}

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password !== confirm) return { error: "Passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "That's your current password." };
    return { error: "Couldn't change your password. Log out, log back in and try again." };
  }
  return { ok: true };
}

// --- Sharing ---------------------------------------------------------------------------

// Ids come from our own pages, but they go into API paths, so only real ids get through.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Messages the API words for people (already invited, your own email, limits).
function apiMessage(e: unknown) {
  if (e instanceof ApiError && [403, 409, 422, 429].includes(e.status) && e.message !== "Request failed") {
    return e.message;
  }
}

/** Who's in a list, for the Share and People panels. */
export async function loadPeople(listId: string): Promise<ListPeople | null> {
  if (!UUID.test(listId)) return null;
  try {
    return await api<ListPeople>(`/lists/${listId}/people`);
  } catch {
    return null;
  }
}

export async function inviteToList(
  listId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = text(formData, "email").toLowerCase();
  if (!email) return { error: "Enter their email address." };
  if (email.length > 254 || !EMAIL.test(email)) return { error: "Check the email address." };
  if (!UUID.test(listId)) return { error: "Couldn't send the invite. Try again." };
  try {
    await api(`/lists/${listId}/invites`, { method: "POST", body: JSON.stringify({ email }) });
  } catch (e) {
    return { error: apiMessage(e) ?? "Couldn't send the invite. Try again." };
  }
  refreshAll();
  return { ok: true };
}

export async function cancelInvite(listId: string, inviteId: string): Promise<ActionState> {
  if (!UUID.test(listId) || !UUID.test(inviteId)) return { error: "Couldn't cancel it. Try again." };
  try {
    await api(`/lists/${listId}/invites/${inviteId}`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) return { error: "Couldn't cancel it. Try again." };
  }
  refreshAll();
  return { ok: true };
}

export async function removeMember(listId: string, userId: string): Promise<ActionState> {
  if (!UUID.test(listId) || !UUID.test(userId)) return { error: "Couldn't remove them. Try again." };
  try {
    await api(`/lists/${listId}/members/${userId}`, { method: "DELETE" });
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) return { error: "Couldn't remove them. Try again." };
  }
  refreshAll();
  return { ok: true };
}

export async function leaveList(listId: string): Promise<ActionState> {
  if (!UUID.test(listId)) return { error: "Couldn't leave the list. Try again." };
  try {
    await api(`/lists/${listId}/leave`, { method: "POST" });
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) {
      return { error: apiMessage(e) ?? "Couldn't leave the list. Try again." };
    }
  }
  refreshAll();
  redirect("/lists");
}

export async function acceptInvite(inviteId: string): Promise<ActionState> {
  if (!UUID.test(inviteId)) return { error: "That invite is no longer open." };
  let listId: string;
  try {
    ({ list_id: listId } = await api<{ list_id: string }>(`/invites/${inviteId}/accept`, { method: "POST" }));
  } catch (e) {
    refreshAll();
    if (e instanceof ApiError && e.status === 404) return { error: "That invite is no longer open." };
    return { error: "Couldn't accept it. Try again." };
  }
  refreshAll();
  redirect(`/lists/${listId}`);
}

export async function declineInvite(inviteId: string): Promise<ActionState> {
  if (!UUID.test(inviteId)) return { ok: true };
  try {
    await api(`/invites/${inviteId}/decline`, { method: "POST" });
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 404)) return { error: "Couldn't decline it. Try again." };
  }
  refreshAll();
  return { ok: true };
}
