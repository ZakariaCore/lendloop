"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { friendlyLoanError, LOAN_STATUS_LABELS } from "@/components/loan-errors";

// قسم طلبات الاستعارة في لوحة التحكم:
// "My requests" = الطلبات التي أرسلتها، و"Incoming" = الطلبات على أدواتي.
export function LoanRequests() {
  const { isAuthenticated } = useConvexAuth();
  const mine = useQuery(api.loans.listMyRequests, isAuthenticated ? {} : "skip");
  const incoming = useQuery(api.loans.listIncomingRequests, isAuthenticated ? {} : "skip");
  const cancelLoan = useMutation(api.loans.cancelLoan);
  const approveLoan = useMutation(api.loans.approveLoan);
  const declineLoan = useMutation(api.loans.declineLoan);
  const markReturned = useMutation(api.loans.markReturned);
  const [error, setError] = useState<string | null>(null);

  // تنفيذ أي إجراء وعرض الخطأ إن فشل
  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(friendlyLoanError(err));
    }
  }

  return (
    <section className="mt-10 grid gap-8 md:grid-cols-2">
      {error && (
        <p role="alert" className="text-sm text-red-600 md:col-span-2">
          {error}
        </p>
      )}

      <div>
        <h2 className="mb-3 text-lg font-semibold">My requests</h2>
        {mine === undefined ? (
          <p className="text-zinc-500">Loading…</p>
        ) : mine.length === 0 ? (
          <p className="text-zinc-500">You have not sent any requests yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {mine.map((loan) => (
              <li key={loan._id} className="rounded-md border border-zinc-200 p-4">
                <p className="font-medium">{loan.toolName}</p>
                <p className="text-sm text-zinc-500">
                  {loan.startDate} to {loan.endDate}
                </p>
                <p className="text-sm">Status: {LOAN_STATUS_LABELS[loan.status]}</p>
                {loan.status === "pending" && (
                  <button
                    className="mt-2 text-sm underline"
                    onClick={() => run(() => cancelLoan({ loanId: loan._id }))}
                  >
                    Cancel request
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Incoming requests</h2>
        {incoming === undefined ? (
          <p className="text-zinc-500">Loading…</p>
        ) : incoming.length === 0 ? (
          <p className="text-zinc-500">No requests for your tools yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {incoming.map((loan) => (
              <li key={loan._id} className="rounded-md border border-zinc-200 p-4">
                <p className="font-medium">{loan.toolName}</p>
                <p className="text-sm text-zinc-500">
                  From {loan.borrowerName} · {loan.startDate} to {loan.endDate}
                </p>
                <p className="text-sm">Status: {LOAN_STATUS_LABELS[loan.status]}</p>
                <div className="mt-2 flex gap-3 text-sm">
                  {loan.status === "pending" && (
                    <>
                      <button
                        className="rounded-md bg-zinc-900 px-3 py-1 text-white"
                        onClick={() => run(() => approveLoan({ loanId: loan._id }))}
                      >
                        Approve
                      </button>
                      <button
                        className="rounded-md border border-zinc-300 px-3 py-1"
                        onClick={() => run(() => declineLoan({ loanId: loan._id }))}
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {loan.status === "approved" && (
                    <button
                      className="rounded-md border border-zinc-300 px-3 py-1"
                      onClick={() => run(() => markReturned({ loanId: loan._id }))}
                    >
                      Mark as returned
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
