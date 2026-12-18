import type { Metadata } from "next";
import { BackLink } from "@/components/ui/bits";
import { ForgotForm } from "../forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <BackLink href="/login">Log in</BackLink>
      <ForgotForm />
    </>
  );
}
