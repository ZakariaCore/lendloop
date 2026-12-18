"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
  returned: "Returned",
};

export function LoanViews() {
  return (
    <section className="mt-10 grid gap-8 md:grid-cols-2">
      <RequestForm />
      <div className="flex flex-col gap-8">
        <MyRequests />
        <IncomingRequests />
      </div>
    </section>
  );
}

function RequestForm() {
  const { isAuthenticated } = useConvexAuth();
  const tools = useQuery(api.tools.listPublicTools, isAuthenticated ? {} : "skip");
  const requestLoan = useMutation(api.loans.requestLoan);

  const [toolId, setToolId] = useState<Id<"tools"> | "">("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!toolId) return;
    setMessage(null);
    setBusy(true);
    try {
      await requestLoan({ toolId, startDate, endDate });
      setMessage("Request sent. The owner will be notified.");
      setToolId("");
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setMessage(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Request to borrow</h2>
      <div className="flex flex-col gap-3">
        <select
          className="rounded-md border border-zinc-300 px-3 py-2"
          value={toolId}
          onChange={(e) => setToolId(e.target.value as Id<"tools">)}
        >
          <option value="">Choose a tool</option>
          {(tools ?? []).map((t) => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </select>
        <label className="flex flex-col gap-1 text-sm text-zinc-600">
          From
          <input
            type="date"
            className="rounded-md border border-zinc-300 px-3 py-2"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-zinc-600">
          To
          <input
            type="date"
            className="rounded-md border border-zinc-300 px-3 py-2"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </label>
        <button
          onClick={submit}
          disabled={busy || !toolId || !startDate || !endDate}
          className="rounded-md bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
        >
          Send request
        </button>
        {message && <p className="text-sm text-zinc-700">{message}</p>}
      </div>
    </div>
  );
}

function MyRequests() {
  const { isAuthenticated } = useConvexAuth();
  const loans = useQuery(api.loans.listMyRequests, isAuthenticated ? {} : "skip");
  const cancelLoan = useMutation(api.loans.cancelLoan);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">My requests</h2>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      {loans === undefined ? (
        <p className="text-zinc-500">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="text-zinc-500">You have not requested anything yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {loans.map((loan) => (
            <li key={loan._id} className="rounded-md border border-zinc-200 p-4">
              <p className="font-medium">{loan.toolName}</p>
              <p className="text-sm text-zinc-500">
                {loan.startDate} → {loan.endDate} · {STATUS_LABELS[loan.status]}
              </p>
              {loan.status === "pending" && (
                <button
                  className="mt-2 text-sm text-red-600 underline"
                  onClick={async () => {
                    setError(null);
                    try {
                      await cancelLoan({ loanId: loan._id });
                    } catch (err) {
                      setError(friendlyError(err));
                    }
                  }}
                >
                  Cancel request
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IncomingRequests() {
  const { isAuthenticated } = useConvexAuth();
  const loans = useQuery(api.loans.listIncomingRequests, isAuthenticated ? {} : "skip");
  const approveLoan = useMutation(api.loans.approveLoan);
  const declineLoan = useMutation(api.loans.declineLoan);
  const markReturned = useMutation(api.loans.markReturned);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Incoming requests</h2>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      {loans === undefined ? (
        <p className="text-zinc-500">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="text-zinc-500">No requests on your tools yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {loans.map((loan) => (
            <li key={loan._id} className="rounded-md border border-zinc-200 p-4">
              <p className="font-medium">{loan.toolName}</p>
              <p className="text-sm text-zinc-500">
                {loan.borrowerName} · {loan.startDate} → {loan.endDate} ·{" "}
                {STATUS_LABELS[loan.status]}
              </p>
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
  );
}

function friendlyError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("OWN_TOOL")) return "You cannot borrow your own tool.";
  if (message.includes("START_IN_PAST")) return "The start date cannot be in the past.";
  if (message.includes("INVALID_DATES")) return "Please check the dates. The end must be after the start.";
  if (message.includes("TOOL_UNAVAILABLE")) return "This tool is no longer available.";
  if (message.includes("DATES_OVERLAP")) return "These dates overlap an approved loan for this tool.";
  if (message.includes("INVALID_STATUS")) return "This action is not allowed for the current status.";
  if (message.includes("FORBIDDEN")) return "You are not allowed to do this.";
  if (message.includes("NOT_FOUND")) return "This request no longer exists.";
  return "Something went wrong. Please try again.";
}
