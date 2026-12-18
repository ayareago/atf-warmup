import type { Metadata } from "next";
import { ResetForm } from "../forms";

// Reached from the email link: /auth/callback signs the user in first, then sends them here.
export const metadata: Metadata = { title: "Set a new password" };

export default function ResetPasswordPage() {
  return <ResetForm />;
}
