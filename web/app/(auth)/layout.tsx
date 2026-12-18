// Sign-in screens: one narrow column, same width on phone and desktop.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-[390px] flex-col gap-6 px-6 pt-16 pb-8 lg:pt-24">
      {children}
    </main>
  );
}
