import { TaskDaily01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";

// Sign-in screens: one narrow column, same width on phone and desktop, with the app's name on top.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-[390px] flex-col gap-6 px-6 pt-10 pb-8 lg:pt-20">
      <p className="mb-4 flex items-center gap-2 text-label font-semibold text-ink">
        <span className="grid size-8 place-items-center rounded-[10px] bg-accent text-on-accent">
          <Icon icon={TaskDaily01Icon} size={18} />
        </span>
        Team 64 to-do
      </p>
      {children}
    </main>
  );
}
