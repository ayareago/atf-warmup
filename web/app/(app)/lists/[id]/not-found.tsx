import { BackLink } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";

// Shown for a deleted list, a made-up id, or a list that belongs to someone else.
export default function ListNotFound() {
  return (
    <>
      <BackLink href="/lists">Lists</BackLink>
      <div className="flex flex-col gap-2">
        <h1 className="text-title-page">This list isn&apos;t here</h1>
        <p className="text-muted">It was deleted, or it belongs to another account.</p>
      </div>
      <ButtonLink href="/lists" variant="secondary">
        Back to your lists
      </ButtonLink>
    </>
  );
}
