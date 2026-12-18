import { Show, SignInButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { ToolsBrowser } from "@/components/ToolsBrowser";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6">
      <section className="grid gap-10 pb-16 pt-16 md:grid-cols-[1.2fr_1fr] md:items-end md:pt-24">
        <div>
          <h1 className="h-display text-5xl md:text-6xl">
            Borrow what you need. Lend what you don&apos;t.
          </h1>
          <p className="mt-6 max-w-md text-lg text-[var(--color-mute)]">
            A board for the neighborhood. List the tools you use once a year, ask for the ones you
            need this weekend, and return them on time.
          </p>
          <div className="mt-8">
            <Suspense>
              <Show when="signed-out">
                <SignInButton>
                  <button className="btn btn-primary">Sign in to lend or borrow</button>
                </SignInButton>
              </Show>
              <Show when="signed-in">
                <Link href="/dashboard" className="btn btn-primary no-underline">
                  Open your dashboard
                </Link>
              </Show>
            </Suspense>
          </div>
        </div>

        <aside className="border-l-2 border-[var(--color-ochre)] pl-6 text-[var(--color-mute)]">
          <p className="text-sm">How it works</p>
          <ol className="mt-3 flex flex-col gap-3 text-[var(--color-ink)]">
            <li>
              <span className="font-semibold">List a tool</span> with its condition and a short note.
            </li>
            <li>
              <span className="font-semibold">Request it</span> for the dates you need.
            </li>
            <li>
              <span className="font-semibold">Approve and return</span>. Reminders go out when a
              return is late.
            </li>
          </ol>
        </aside>
      </section>

      <ToolsBrowser />
    </main>
  );
}
