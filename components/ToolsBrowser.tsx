"use client";

import { api } from "@/convex/_generated/api";
import { useQuery } from "convex/react";
import { useState } from "react";

const CATEGORIES = [
  { key: "power-tools", label: "Power tools" },
  { key: "garden", label: "Garden" },
  { key: "kitchen", label: "Kitchen" },
  { key: "camping", label: "Camping" },
  { key: "other", label: "Other" },
] as const;

type Category = (typeof CATEGORIES)[number]["key"];

const LABEL: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c.label]),
);

export function ToolsBrowser() {
  const [category, setCategory] = useState<Category | undefined>(undefined);
  const tools = useQuery(api.tools.listPublicTools, { category });

  return (
    <section id="board" className="scroll-mt-24 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="h-section">On the board</h2>
        {tools !== undefined && (
          <p className="text-sm text-[var(--color-mute)]">
            {tools.length} {tools.length === 1 ? "tool" : "tools"} available
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        <button
          className="pill"
          aria-pressed={category === undefined}
          onClick={() => setCategory(undefined)}
        >
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            className="pill"
            aria-pressed={category === c.key}
            onClick={() => setCategory(c.key)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tools === undefined ? (
          <p className="text-[var(--color-mute)]">Loading the board…</p>
        ) : tools.length === 0 ? (
          <div className="panel">
            <p className="font-semibold">Nothing here yet.</p>
            <p className="mt-1 text-[var(--color-mute)]">
              {category
                ? "No tools in this category right now. Try another filter."
                : "Be the first to list a tool. Sign in to add one from your dashboard."}
            </p>
          </div>
        ) : (
          <ul className="board-list">
            {tools.map((tool) => (
              <li key={tool._id} className="flex items-baseline justify-between gap-4">
                <span className="h-section text-xl">{tool.name}</span>
                <span className="shrink-0 text-sm text-[var(--color-mute)]">
                  {LABEL[tool.category]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
