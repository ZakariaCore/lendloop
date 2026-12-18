"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";

// Only visible to admins. The server rejects non-admins anyway.
export function AdminPanel() {
  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : "skip");

  if (!me || me.role !== "admin") return null;

  return (
    <section className="mt-10 rounded-md border-2 border-zinc-900 p-6">
      <h2 className="mb-6 text-xl font-semibold">Admin</h2>
      <div className="grid gap-8 md:grid-cols-2">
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
      <h3 className="mb-3 font-medium">All listings</h3>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      {tools === undefined ? (
        <p className="text-zinc-500">Loading…</p>
      ) : tools.length === 0 ? (
        <p className="text-zinc-500">No active listings.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tools.map((tool) => (
            <li key={tool._id} className="flex items-center justify-between text-sm">
              <span>{tool.name}</span>
              <button
                className="text-red-600 underline"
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
      <h3 className="mb-3 font-medium">Users</h3>
      {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
      {users === undefined ? (
        <p className="text-zinc-500">Loading…</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {users.map((u) => (
            <li key={u._id} className="flex items-center justify-between text-sm">
              <span>
                {u.name} <span className="text-zinc-500">({u.role})</span>
              </span>
              {u.role === "user" && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={u.trustedLender}
                    onChange={async (e) => {
                      setError(null);
                      try {
                        await setTrusted({ userId: u._id, trusted: e.target.checked });
                      } catch {
                        setError("Could not update this user.");
                      }
                    }}
                  />
                  Trusted Lender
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
    <div className="mt-8">
      <h3 className="mb-3 font-medium">All loans</h3>
      {loans === undefined ? (
        <p className="text-zinc-500">Loading…</p>
      ) : loans.length === 0 ? (
        <p className="text-zinc-500">No loans yet.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {loans.map((loan) => (
            <li key={loan._id} className="rounded-md border border-zinc-200 p-3">
              {loan.toolName} · {loan.borrowerName} → {loan.lenderName} · {loan.startDate} →{" "}
              {loan.endDate} · {loan.status}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
