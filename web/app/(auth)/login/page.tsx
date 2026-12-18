import type { Metadata } from "next";
import { Suspense } from "react";
import { GoogleError, LogInForm } from "../forms";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <Suspense fallback={null}>
        <GoogleError />
      </Suspense>
      <LogInForm />
    </>
  );
}
