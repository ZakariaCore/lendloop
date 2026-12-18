"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";

const STATUS_LABELS: Record<string, string> = {
  pending: "Waiting for approval",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
  returned: "Returned",
};

// Only visible to admins. The server rejects non-admins anyway.
export function AdminPanel() {
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");

  if (!me || me.role !== "admin") return null;

  return (
    <section className="panel mt-20" aria-labelledby="admin">
      <h2 id="admin" className="h-section">Admin</h2>
      <p className="mt-2 text-[var(--color-mute)]">
        Oversight for the whole board. Changes here affect every neighbor.
      </p>

      <div className="mt-10 grid gap-14 md:grid-cols-2">
        <ListingsAdmin />
        <UsersAdmin />
      </div>

      <LoansAdmin />
    </section>
  );
}

function ListingsAdmin() {
  const tools = useQuery(api.tools.listPublicTools, {});
  const removeTool = useMutation(api.admin.adminRemoveTool);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <h3 className="font-semibold">All listings</h3>
      {error && <p className="notice notice-error mt-2">{error}</p>}
      {tools === undefined ? (
        <p className="mt-3 text-[var(--color-mute)]">Loading…</p>
      ) : tools.length === 0 ? (
        <p className="mt-3 text-[var(--color-mute)]">No active listings.</p>
      ) : (
        <ul className="board-list mt-3">
          {tools.map((tool) => (
            <li key={tool._id} className="flex items-center justify-between gap-4">
              <span>{tool.name}</span>
              <button
                className="btn-text is-danger"
                onClick={async () => {
                  setError(null);
                  try {
                    await removeTool({ toolId: tool._id });
                  } catch {
                    setError("Could not remove this listing.");
                  }
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UsersAdmin() {
  const users = useQuery(api.admin.adminListUsers, {});
  const setTrusted = useMutation(api.admin.adminSetTrustedLender);
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <h3 className="font-semibold">Neighbors</h3>
      {error && <p className="notice notice-error mt-2">{error}</p>}
      {users === undefined ? (
        <p className="mt-3 text-[var(--color-mute)]">Loading…</p>
      ) : (
        <ul className="board-list mt-3">
          {users.map((u) => (
            <li key={u._id} className="flex items-center justify-between gap-4">
              <span>
                {u.name}
                {u.role === "admin" && (
                  <span className="ml-2 text-sm text-[var(--color-mute)]">Admin</span>
                )}
              </span>
              {u.role === "user" && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={u.trustedLender}
                    onChange={async (e) => {
                      setError(null);
                      try {
                        await setTrusted({ userId: u._id, trusted: e.target.checked });
                      } catch {
                        setError("Could not update this neighbor.");
                      }
                    }}
                  />
                  Trusted lender
                </label>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LoansAdmin() {
  const loans = useQuery(api.admin.adminListAllLoans, {});

  return (
    <div className="mt-14">
      <h3 className="font-semibold">All loans</h3>
      {loans === undefined ? (
        <p className="mt-3 text-[var(--color-mute)]">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="mt-3 text-[var(--color-mute)]">No loans yet.</p>
      ) : (
        <ul className="board-list mt-3">
          {loans.map((loan) => (
            <li key={loan._id}>
              <p className="font-semibold">{loan.toolName}</p>
              <p className="text-sm text-[var(--color-mute)]">
                {loan.borrowerName} borrows from {loan.lenderName}, {loan.startDate} to{" "}
                {loan.endDate}
              </p>
              <p className="status mt-1" data-state={loan.status}>
                {STATUS_LABELS[loan.status]}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
