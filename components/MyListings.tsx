"use client";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { useState } from "react";

const CATEGORIES = [
  { key: "power-tools", label: "Power tools" },
  { key: "garden", label: "Garden" },
  { key: "kitchen", label: "Kitchen" },
  { key: "camping", label: "Camping" },
  { key: "other", label: "Other" },
] as const;

const CONDITIONS = [
  { key: "like-new", label: "Like new" },
  { key: "good", label: "Good" },
  { key: "fair", label: "Fair" },
] as const;

type Category = (typeof CATEGORIES)[number]["key"];
type Condition = (typeof CONDITIONS)[number]["key"];

type Draft = {
  id?: Id<"tools">;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

const EMPTY: Draft = { name: "", category: "other", condition: "good", description: "" };

export function MyListings() {
  const { isAuthenticated } = useConvexAuth();
  const tools = useQuery(api.tools.listMyTools, isAuthenticated ? {} : "skip");
  const createTool = useMutation(api.tools.createTool);
  const updateTool = useMutation(api.tools.updateTool);
  const deleteTool = useMutation(api.tools.deleteTool);

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setError(null);
    setBusy(true);
    try {
      const { id, ...fields } = draft;
      if (id) {
        await updateTool({ toolId: id, ...fields });
      } else {
        await createTool(fields);
      }
      setDraft(EMPTY);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(toolId: Id<"tools">) {
    setError(null);
    try {
      await deleteTool({ toolId });
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  return (
    <section className="mt-8 grid gap-8 md:grid-cols-2">
      <div>
        <h2 className="mb-3 text-lg font-semibold">
          {draft.id ? "Edit tool" : "Add a tool"}
        </h2>
        <div className="flex flex-col gap-3">
          <input
            className="rounded-md border border-zinc-300 px-3 py-2"
            placeholder="Name"
            maxLength={80}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          <select
            className="rounded-md border border-zinc-300 px-3 py-2"
            value={draft.category}
            onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            className="rounded-md border border-zinc-300 px-3 py-2"
            value={draft.condition}
            onChange={(e) => setDraft({ ...draft, condition: e.target.value as Condition })}
          >
            {CONDITIONS.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <textarea
            className="rounded-md border border-zinc-300 px-3 py-2"
            placeholder="Short description (optional)"
            maxLength={500}
            rows={3}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={busy || draft.name.trim().length === 0}
              className="rounded-md bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
            >
              {draft.id ? "Save changes" : "Add tool"}
            </button>
            {draft.id && (
              <button
                onClick={() => setDraft(EMPTY)}
                className="rounded-md border border-zinc-300 px-4 py-2"
              >
                Cancel
              </button>
            )}
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">My listings</h2>
        {tools === undefined ? (
          <p className="text-zinc-500">Loading…</p>
        ) : tools.length === 0 ? (
          <p className="text-zinc-500">You have not listed any tools yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {tools.map((tool) => (
              <li key={tool._id} className="rounded-md border border-zinc-200 p-4">
                <p className="font-medium">{tool.name}</p>
                <p className="text-sm text-zinc-500">
                  {CATEGORIES.find((c) => c.key === tool.category)?.label} ·{" "}
                  {CONDITIONS.find((c) => c.key === tool.condition)?.label}
                </p>
                <div className="mt-2 flex gap-3 text-sm">
                  <button
                    className="underline"
                    onClick={() =>
                      setDraft({
                        id: tool._id,
                        name: tool.name,
                        category: tool.category,
                        condition: tool.condition,
                        description: tool.description,
                      })
                    }
                  >
                    Edit
                  </button>
                  <button className="text-red-600 underline" onClick={() => remove(tool._id)}>
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function friendlyError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("INVALID_NAME")) return "The name is required (up to 80 characters).";
  if (message.includes("INVALID_DESCRIPTION")) return "The description is too long.";
  if (message.includes("FORBIDDEN")) return "You can only change your own tools.";
  if (message.includes("NOT_FOUND")) return "This tool no longer exists.";
  return "Something went wrong. Please try again.";
}
