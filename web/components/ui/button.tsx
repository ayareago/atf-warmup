import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "danger";

// Press feedback: scale to 0.97 over 150ms ease-out (Emil Kowalski's button rule).
const base =
  "inline-flex h-14 items-center justify-center gap-2.5 rounded-full px-5 select-none transition-transform duration-150 ease-out active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100";

const variants: Record<Variant, string> = {
  // Orange means "make something new". White label must stay 19px bold for contrast.
  primary: "bg-primary-gradient shadow-glow text-on-primary text-button-primary",
  secondary: "border border-line bg-surface text-ink text-button",
  danger: "bg-danger text-on-danger text-button",
};

export function buttonClass(variant: Variant = "primary", extra = "") {
  return `${base} ${variants[variant]} ${extra}`;
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
