"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; fieldErrors?: { email?: string; password?: string } };

function readForm(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fieldErrors: AuthState["fieldErrors"] = {};
  if (!email) fieldErrors.email = "Enter your email.";
  if (!password) fieldErrors.password = "Enter a password.";
  return { email, password, fieldErrors };
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password, fieldErrors } = readForm(formData);
  if (password && password.length < 8) fieldErrors.password = "Use at least 8 characters.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) {
    // Supabase only says this when "Confirm email" is off (see TECH_PRD.md).
    if (error.code === "user_already_exists" || /already registered/i.test(error.message)) {
      return { fieldErrors: { email: "An account with this email already exists." } };
    }
    return { error: error.message };
  }
  redirect("/lists");
}

export async function logIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password, fieldErrors } = readForm(formData);
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don't match." };
  redirect("/lists");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
