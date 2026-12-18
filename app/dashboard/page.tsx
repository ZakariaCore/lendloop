import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminPanel } from "@/components/AdminPanel";
import { EnsureUser } from "@/components/EnsureUser";
import { BorrowingPanel, IncomingRequests } from "@/components/LoanViews";
import { MyListings } from "@/components/MyListings";

async function DashboardContent() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return (
    <main className="mx-auto max-w-5xl px-6 pb-24 pt-12">
      <EnsureUser />
      <h1 className="h-display text-4xl">Your board</h1>
      <p className="mt-2 text-[var(--color-mute)]">
        Manage what you lend, what you borrow, and the requests waiting on you.
      </p>

      <div className="mt-12 grid gap-14 md:grid-cols-2">
        <section aria-labelledby="lending">
          <h2 id="lending" className="h-section">Lending</h2>
          <MyListings />
          <IncomingRequests />
        </section>
        <section aria-labelledby="borrowing">
          <h2 id="borrowing" className="h-section">Borrowing</h2>
          <div className="mt-6">
            <BorrowingPanel />
          </div>
        </section>
      </div>

      <AdminPanel />
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense>
      <DashboardContent />
    </Suspense>
  );
}
