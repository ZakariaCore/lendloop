import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import { ToolsBrowser } from "@/components/ToolsBrowser";

export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col p-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">LendLoop</h1>
          <p className="text-zinc-500">Borrow what you need. Lend what you don&apos;t.</p>
        </div>
        <Suspense>
          <Show when="signed-out">
            <SignInButton>
              <button className="rounded-md bg-zinc-900 px-4 py-2 text-white">
                Sign in to lend or borrow
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <UserButton />
          </Show>
        </Suspense>
      </header>
      <ToolsBrowser />
    </main>
  );
}
