// Reads from the FastAPI back end. FastAPI only ever returns the signed-in user's rows.
import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { api, ApiError, type InviteForMe, type TodoItem, type TodoList } from "@/lib/api";

export const getLists = cache(() => api<TodoList[]>("/lists"));

// Lists other people want to share with you, waiting for Accept or Decline.
export const getInvites = cache(() => api<InviteForMe[]>("/invites"));

// Another user's list and a made-up id both end on the same "not found" page.
async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 422)) notFound();
    throw e;
  }
}

export const getList = cache((id: string) => orNotFound(api<TodoList>(`/lists/${id}`)));
export const getItems = cache((id: string) => orNotFound(api<TodoItem[]>(`/lists/${id}/items`)));
