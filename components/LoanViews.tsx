"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";

const STATUS_LABELS: Record<string, string> = {
  pending: "Waiting for approval",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
  returned: "Returned",
};

// Borrowing: request a tool, see the status of what you asked for.
export function BorrowingPanel() {
  return (
    <div className="flex flex-col gap-12">
      <RequestForm />
      <MyRequests />
    </div>
  );
}

// Lending: requests that arrived for tools you own.
export function IncomingRequests() {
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
    <div className="mt-10">
      <h3 className="font-semibold">Incoming requests</h3>
      {error && <p className="notice notice-error mt-2">{error}</p>}
      {loans === undefined ? (
        <p className="mt-3 text-[var(--color-mute)]">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="mt-3 text-[var(--color-mute)]">No requests on your tools yet.</p>
      ) : (
        <ul className="board-list mt-3">
          {loans.map((loan) => (
            <li key={loan._id}>
              <p className="font-semibold">{loan.toolName}</p>
              <p className="text-sm text-[var(--color-mute)]">
                {loan.borrowerName} wants it from {loan.startDate} to {loan.endDate}
              </p>
              <p className="status mt-1" data-state={loan.status}>
                {STATUS_LABELS[loan.status]}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {loan.status === "pending" && (
                  <>
                    <button
                      className="btn btn-primary"
                      onClick={() => run(() => approveLoan({ loanId: loan._id }))}
                    >
                      Approve
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={() => run(() => declineLoan({ loanId: loan._id }))}
                    >
                      Decline
                    </button>
                  </>
                )}
                {loan.status === "approved" && (
                  <button
                    className="btn btn-ghost"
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

function RequestForm() {
  const { isAuthenticated } = useConvexAuth();
  const tools = useQuery(api.tools.listPublicTools, isAuthenticated ? {} : "skip");
  const requestLoan = useMutation(api.loans.requestLoan);

  const [toolId, setToolId] = useState<Id<"tools"> | "">("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!toolId) return;
    setMessage(null);
    setBusy(true);
    try {
      await requestLoan({ toolId, startDate, endDate });
      setMessage({ kind: "ok", text: "Request sent. The owner will see it under Incoming." });
      setToolId("");
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setMessage({ kind: "error", text: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h3 className="font-semibold">Request a tool</h3>
      <div className="mt-4 grid gap-4">
        <label className="field-label">
          Tool
          <select
            className="field"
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
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="field-label">
            From
            <input
              type="date"
              className="field"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>
          <label className="field-label">
            Until
            <input
              type="date"
              className="field"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>
        </div>
        <div>
          <button
            className="btn btn-primary"
            onClick={submit}
            disabled={busy || !toolId || !startDate || !endDate}
          >
            Request to borrow
          </button>
        </div>
        {message && (
          <p className={`notice ${message.kind === "ok" ? "notice-ok" : "notice-error"}`}>
            {message.text}
          </p>
        )}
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
      <h3 className="font-semibold">My requests</h3>
      {error && <p className="notice notice-error mt-2">{error}</p>}
      {loans === undefined ? (
        <p className="mt-3 text-[var(--color-mute)]">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="mt-3 text-[var(--color-mute)]">You have not requested a tool yet.</p>
      ) : (
        <ul className="board-list mt-3">
          {loans.map((loan) => (
            <li key={loan._id}>
              <p className="font-semibold">{loan.toolName}</p>
              <p className="text-sm text-[var(--color-mute)]">
                {loan.startDate} to {loan.endDate}
              </p>
              <p className="status mt-1" data-state={loan.status}>
                {STATUS_LABELS[loan.status]}
              </p>
              {loan.status === "pending" && (
                <button
                  className="btn-text is-danger mt-2"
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

function friendlyError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("OWN_TOOL")) return "You cannot borrow your own tool.";
  if (message.includes("START_IN_PAST")) return "The start date cannot be in the past.";
  if (message.includes("INVALID_DATES")) return "The end date must be after the start date.";
  if (message.includes("TOOL_UNAVAILABLE")) return "This tool is no longer available.";
  if (message.includes("DATES_OVERLAP")) return "These dates overlap an approved loan for this tool.";
  if (message.includes("INVALID_STATUS")) return "This action is not allowed for the current status.";
  if (message.includes("FORBIDDEN")) return "You are not allowed to do this.";
  if (message.includes("NOT_FOUND")) return "This request no longer exists.";
  return "Something went wrong. Please try again.";
}
