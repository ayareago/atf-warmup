import type { Metadata } from "next";
import { BackLink } from "@/components/ui/bits";
import { ChangePasswordForm } from "./form";

export const metadata: Metadata = { title: "Change password" };

export default function ChangePasswordPage() {
  return (
    <>
      <BackLink href="/settings">Settings</BackLink>
      <h1 className="text-title-page">Change password</h1>
      <ChangePasswordForm />
    </>
  );
}
