import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignUpPage() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-6 py-16">
      <p className="h-display text-2xl">Join the neighborhood board</p>
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}
