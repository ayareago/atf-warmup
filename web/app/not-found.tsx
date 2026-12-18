import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[390px] flex-col gap-6 px-6 pt-24 pb-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-title-page">Page not found</h1>
        <p className="text-muted">The link may be old or mistyped.</p>
      </div>
      <ButtonLink href="/lists" variant="secondary">
        Go to your lists
      </ButtonLink>
    </main>
  );
}
