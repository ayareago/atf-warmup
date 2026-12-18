import { Add01Icon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { Icon } from "./icon";

// Orange plus: the one "create" action in a list (Figma "Icon/Add (primary)").
export function AddIcon() {
  return (
    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-gradient text-on-primary shadow-[inset_0_-1px_4px_rgb(255_215_197/0.75)]">
      <Icon icon={Add01Icon} size={16} strokeWidth={2} />
    </span>
  );
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-full bg-accent text-label text-on-accent"
    >
      {initials(name)}
    </span>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex h-11 items-center gap-1 self-start rounded-full pr-3 pl-1 text-label text-accent"
    >
      <Icon icon={ArrowLeft01Icon} />
      {children}
    </Link>
  );
}

export function Banner({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-[14px] bg-[color-mix(in_srgb,var(--danger)_9%,transparent)] px-4 py-3 text-label text-danger"
    >
      {children}
    </p>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl bg-surface px-[18px] py-1 shadow-card ${className}`}>{children}</div>
  );
}
