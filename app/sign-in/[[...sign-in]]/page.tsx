import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-6 py-16">
      <p className="h-display text-2xl">Sign in to LendLoop</p>
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
