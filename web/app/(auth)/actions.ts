"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = {
  error?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "password" | "confirm", string>>;
  sentTo?: string;
  // What was typed, sent back so the form doesn't empty itself after an error. Never the password.
  values?: { name?: string; email?: string };
};

const str = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();

async function siteOrigin() {
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = str(formData, "name");
  const email = str(formData, "email");
  const password = String(formData.get("password") ?? "");
  const fieldErrors: FormState["fieldErrors"] = {};
  if (!name) fieldErrors.name = "Enter your name.";
  if (!email) fieldErrors.email = "Enter your email.";
  if (!password) fieldErrors.password = "Enter a password.";
  else if (password.length < 8) fieldErrors.password = "Use at least 8 characters.";
  const values = { name, email };
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } },
  });
  if (error) {
    // Supabase only says this when "Confirm email" is off (see TECH_PRD.md).
    if (error.code === "user_already_exists" || /already registered/i.test(error.message)) {
      return { fieldErrors: { email: "An account with this email already exists." }, values };
    }
    if (error.code === "validation_failed" || /email/i.test(error.message)) {
      return { fieldErrors: { email: "Enter a valid email." }, values };
    }
    return { error: error.message, values };
  }
  redirect("/lists");
}

export async function logIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = str(formData, "email");
  const password = String(formData.get("password") ?? "");
  const fieldErrors: FormState["fieldErrors"] = {};
  if (!email) fieldErrors.email = "Enter your email.";
  if (!password) fieldErrors.password = "Enter your password.";
  const values = { email };
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email or password is incorrect.", values };
  redirect("/lists");
}

export async function continueWithGoogle() {
  if (process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN !== "on") redirect("/login");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteOrigin()}/auth/callback?next=/lists` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function sendResetLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = str(formData, "email");
  if (!email) return { fieldErrors: { email: "Enter your email." } };

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });
  // Same answer whether or not the account exists, so emails can't be probed.
  return { sentTo: email };
}

// The reset link stopped working. The form shows its own message with a link to get a new one.
const LINK_EXPIRED = "link-expired";

export async function setNewPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { fieldErrors: { password: "Use at least 8 characters." } };
  if (password !== confirm) return { fieldErrors: { confirm: "Passwords don't match." } };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") {
      return { fieldErrors: { password: "That's your current password." } };
    }
    return { error: LINK_EXPIRED };
  }
  redirect("/lists");
}

export async function logOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
