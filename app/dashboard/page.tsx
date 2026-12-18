import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminPanel } from "@/components/AdminPanel";
import { EnsureUser } from "@/components/EnsureUser";
import { LoanViews } from "@/components/LoanViews";
import { MyListings } from "@/components/MyListings";

async function DashboardContent() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  return (
    <main className="mx-auto max-w-5xl p-8">
      <EnsureUser />
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <MyListings />
      <LoanViews />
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
