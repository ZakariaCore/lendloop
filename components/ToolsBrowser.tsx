"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { EnsureUser } from "@/components/EnsureUser";
import { friendlyLoanError } from "@/components/loan-errors";
import { useState } from "react";

const CATEGORY_LABELS: Record<string, string> = {
  "power-tools": "Power tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  other: "Other",
};

const CATEGORY_KEYS = Object.keys(CATEGORY_LABELS);

type Category = "power-tools" | "garden" | "kitchen" | "camping" | "other";

export function ToolsBrowser() {
  const [category, setCategory] = useState<Category | undefined>(undefined);
  const tools = useQuery(api.tools.listPublicTools, { category });

  return (
    <section className="mt-8">
      <EnsureUser />
      <div className="mb-4 flex flex-wrap gap-2">
        <FilterButton active={!category} onClick={() => setCategory(undefined)}>
          All
        </FilterButton>
        {CATEGORY_KEYS.map((key) => (
          <FilterButton
            key={key}
            active={category === key}
            onClick={() => setCategory(key as Category)}
          >
            {CATEGORY_LABELS[key]}
          </FilterButton>
        ))}
      </div>

      {tools === undefined ? (
        <p className="text-zinc-500">Loading tools…</p>
      ) : tools.length === 0 ? (
        <p className="text-zinc-500">No tools available in this category yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {tools.map((tool) => (
            <li key={tool._id} className="rounded-md border border-zinc-200 p-4">
              <p className="font-medium">{tool.name}</p>
              <p className="text-sm text-zinc-500">{CATEGORY_LABELS[tool.category]}</p>
              <RequestLoan toolId={tool._id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// نموذج طلب الاستعارة لكل أداة. يظهر للمستخدم المسجّل فقط.
function RequestLoan({ toolId }: { toolId: Id<"tools"> }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const requestLoan = useMutation(api.loans.requestLoan);
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // اليوم بصيغة YYYY-MM-DD، نفس طريقة الخادم
  const today = new Date().toISOString().slice(0, 10);

  if (isLoading) return null;
  if (!isAuthenticated) {
    return <p className="mt-3 text-sm text-zinc-500">Sign in to request this tool.</p>;
  }

  async function send() {
    setError(null);
    setSent(false);
    setBusy(true);
    try {
      await requestLoan({ toolId, startDate, endDate });
      setSent(true);
      setOpen(false);
      setStartDate("");
      setEndDate("");
    } catch (err) {
      setError(friendlyLoanError(err));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="mt-3">
        <button
          onClick={() => {
            setOpen(true);
            setSent(false);
          }}
          className="rounded-md border border-zinc-300 px-3 py-1 text-sm"
        >
          Request to borrow
        </button>
        {sent && (
          <p role="status" className="mt-2 text-sm text-green-700">
            Request sent. The owner will reply.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      <label className="text-sm">
        Start date
        <input
          type="date"
          min={today}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="mt-1 block w-full rounded-md border border-zinc-300 px-3 py-2"
        />
      </label>
      <label className="text-sm">
        End date
        <input
          type="date"
          min={startDate || today}
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="mt-1 block w-full rounded-md border border-zinc-300 px-3 py-2"
        />
      </label>
      <div className="flex gap-2">
        <button
          onClick={send}
          disabled={busy || !startDate || !endDate}
          className="rounded-md bg-zinc-900 px-3 py-1 text-sm text-white disabled:opacity-50"
        >
          Send request
        </button>
        <button
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="rounded-md border border-zinc-300 px-3 py-1 text-sm"
        >
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-sm ${
        active ? "bg-zinc-900 text-white" : "border border-zinc-300 text-zinc-700"
      }`}
    >
      {children}
    </button>
  );
}
