"use client";

import { Mail01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Banner } from "@/components/ui/bits";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import {
  continueWithGoogle,
  logIn,
  sendResetLink,
  setNewPassword,
  signUp,
  type FormState,
} from "./actions";

function SwitchLine({ text, href, link }: { text: string; href: string; link: string }) {
  return (
    <p className="text-center text-label text-muted">
      {text}{" "}
      <Link href={href} className="text-accent">
        {link}
      </Link>
    </p>
  );
}

// Shown only once Google is switched on in Supabase (needs a Google Cloud client ID first).
const GOOGLE_ON = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === "on";

function GoogleButton() {
  return (
    <form action={continueWithGoogle}>
      <Button type="submit" variant="secondary" className="w-full">
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continue with Google
      </Button>
    </form>
  );
}

function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-caption text-muted" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      or
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

// One wording for a dead reset link, wherever it shows up.
function ExpiredLink() {
  return (
    <Banner>
      That link has expired.{" "}
      <Link href="/forgot-password" className="font-semibold underline underline-offset-2">
        Get a new one
      </Link>
    </Banner>
  );
}

export function GoogleError() {
  const params = useSearchParams();
  const error = params.get("error");
  if (error === "google") return <Banner>Google sign-in didn&apos;t work. Try again or use email.</Banner>;
  if (error === "link") return <ExpiredLink />;
  return null;
}

export function SignUpForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});
  const fe = state.fieldErrors ?? {};
  return (
    <>
      <h1 className="text-title-page">Create your account</h1>
      {GOOGLE_ON && (
        <>
          <GoogleButton />
          <OrDivider />
        </>
      )}
      <form action={action} noValidate className="flex flex-col gap-6">
        {state.error && <Banner>{state.error}</Banner>}
        <div className="flex flex-col gap-4">
          <Field label="Name" name="name" autoComplete="name" defaultValue={state.values?.name} error={fe.name} />
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            error={fe.email}
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters"
            error={fe.password}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <SwitchLine text="Already have an account?" href="/login" link="Log in" />
    </>
  );
}

export function LogInForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(logIn, {});
  const fe = state.fieldErrors ?? {};
  return (
    <>
      <h1 className="text-title-page">Welcome back</h1>
      {GOOGLE_ON && (
        <>
          <GoogleButton />
          <OrDivider />
        </>
      )}
      <form action={action} noValidate className="flex flex-col gap-6">
        {state.error && <Banner>{state.error}</Banner>}
        <div className="flex flex-col gap-4">
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            error={fe.email}
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            error={fe.password}
          />
          <Link href="/forgot-password" className="self-end py-1 text-label text-accent">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <SwitchLine text="New here?" href="/signup" link="Create an account" />
    </>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(sendResetLink, {});

  if (state.sentTo) {
    return (
      <>
        <span className="grid size-14 place-items-center rounded-full border border-glass-line bg-glass text-accent">
          <Icon icon={Mail01Icon} size={24} />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-title-page">Check your email</h1>
          <p className="text-muted">We sent a reset link to {state.sentTo}.</p>
        </div>
        <ButtonLink href="/login" variant="secondary">
          Back to log in
        </ButtonLink>
        <form action={action} className="text-center text-label text-muted">
          <input type="hidden" name="email" value={state.sentTo} />
          No email?{" "}
          <button type="submit" className="text-accent" disabled={pending}>
            Send it again
          </button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1 className="text-title-page">Reset your password</h1>
      <form action={action} noValidate className="flex flex-col gap-6">
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          autoFocus
          error={state.fieldErrors?.email}
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send reset link"}
        </Button>
      </form>
    </>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setNewPassword, {});
  const fe = state.fieldErrors ?? {};
  return (
    <>
      <h1 className="text-title-page">Set a new password</h1>
      <form action={action} noValidate className="flex flex-col gap-6">
        {state.error === "link-expired" ? <ExpiredLink /> : state.error && <Banner>{state.error}</Banner>}
        <div className="flex flex-col gap-4">
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters"
            error={fe.password}
          />
          <Field
            label="Confirm new password"
            name="confirm"
            type="password"
            autoComplete="new-password"
            error={fe.confirm}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save password"}
        </Button>
      </form>
    </>
  );
}
