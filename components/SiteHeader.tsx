"use client";

import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--color-line)] bg-[var(--color-paper)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="flex items-center gap-2 no-underline">
          <span className="inline-block h-3 w-3 rounded-full bg-[var(--color-ochre)]" aria-hidden />
          <span className="h-display text-xl">LendLoop</span>
        </Link>

        <nav className="flex items-center gap-5" aria-label="Main">
          <Link href="/#board" className="nav-link">
            Browse tools
          </Link>
          <Suspense>
            <Show when="signed-in">
              <Link href="/dashboard" className="nav-link">
                Dashboard
              </Link>
              <UserButton />
            </Show>
            <Show when="signed-out">
              <SignInButton>
                <button className="btn btn-primary">Sign in</button>
              </SignInButton>
            </Show>
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
