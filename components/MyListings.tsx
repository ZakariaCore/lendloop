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
      if (draft.id === toolId) setDraft(EMPTY);
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const isEditing = Boolean(draft.id);

  return (
    <div>
      <div className="mt-6 grid gap-4">
        <h3 className="font-semibold">{isEditing ? "Edit tool" : "Add a tool"}</h3>

        <label className="field-label">
          Name
          <input
            className="field"
            placeholder="Cordless drill"
            maxLength={80}
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="field-label">
            Category
            <select
              className="field"
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}
            >
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Condition
            <select
              className="field"
              value={draft.condition}
              onChange={(e) => setDraft({ ...draft, condition: e.target.value as Condition })}
            >
              {CONDITIONS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field-label">
          Note for borrowers (optional)
          <textarea
            className="field"
            placeholder="Two batteries and a case included"
            maxLength={500}
            rows={3}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            className="btn btn-primary"
            onClick={save}
            disabled={busy || draft.name.trim().length === 0}
          >
            {isEditing ? "Save changes" : "Add tool"}
          </button>
          {isEditing && (
            <button className="btn btn-ghost" onClick={() => setDraft(EMPTY)}>
              Cancel
            </button>
          )}
        </div>
        {error && <p className="notice notice-error">{error}</p>}
      </div>

      <div className="mt-10">
        <h3 className="font-semibold">Your tools</h3>
        {tools === undefined ? (
          <p className="mt-3 text-[var(--color-mute)]">Loading…</p>
        ) : tools.length === 0 ? (
          <p className="mt-3 text-[var(--color-mute)]">
            You have not listed a tool yet. Add one above to start lending.
          </p>
        ) : (
          <ul className="board-list mt-3">
            {tools.map((tool) => (
              <li key={tool._id}>
                <p className="font-semibold">{tool.name}</p>
                <p className="text-sm text-[var(--color-mute)]">
                  {CATEGORIES.find((c) => c.key === tool.category)?.label},{" "}
                  {CONDITIONS.find((c) => c.key === tool.condition)?.label.toLowerCase()}
                </p>
                <div className="mt-2 flex gap-4">
                  <button
                    className="btn-text"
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
                  <button className="btn-text is-danger" onClick={() => remove(tool._id)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function friendlyError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("INVALID_NAME")) return "Give the tool a name (up to 80 characters).";
  if (message.includes("INVALID_DESCRIPTION")) return "The note is too long.";
  if (message.includes("FORBIDDEN")) return "You can only change your own tools.";
  if (message.includes("NOT_FOUND")) return "This tool no longer exists.";
  return "Something went wrong. Please try again.";
}
