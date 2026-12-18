import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";

const modules = import.meta.glob("../../convex/**/*.*s");

async function seedUser(t: ReturnType<typeof convexTest>, clerkId: string) {
  return await t.run((ctx) =>
    ctx.db.insert("users", { clerkId, name: clerkId, role: "user", trustedLender: false }),
  );
}

const sampleTool = {
  name: "Drill",
  category: "power-tools" as const,
  condition: "good" as const,
  description: "Cordless, two batteries",
};

describe("createTool", () => {
  it("sets ownerId from the verified identity", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await seedUser(t, "clerk_a");
    const as = t.withIdentity({ subject: "clerk_a" });

    const toolId = await as.mutation(api.tools.createTool, sampleTool);
    const tool = await t.run((ctx) => ctx.db.get(toolId));
    expect(tool?.ownerId).toBe(ownerId);
    expect(tool?.isActive).toBe(true);
  });

  it("rejects an empty name", async () => {
    const t = convexTest(schema, modules);
    await seedUser(t, "clerk_a");
    const as = t.withIdentity({ subject: "clerk_a" });
    await expect(as.mutation(api.tools.createTool, { ...sampleTool, name: "   " })).rejects.toThrow(
      "INVALID_NAME",
    );
  });
});

describe("updateTool and deleteTool ownership", () => {
  it("blocks another user from updating a tool", async () => {
    const t = convexTest(schema, modules);
    await seedUser(t, "clerk_owner");
    await seedUser(t, "clerk_other");
    const toolId = await t
      .withIdentity({ subject: "clerk_owner" })
      .mutation(api.tools.createTool, sampleTool);

    await expect(
      t.withIdentity({ subject: "clerk_other" }).mutation(api.tools.updateTool, {
        toolId,
        name: "Hacked",
      }),
    ).rejects.toThrow("FORBIDDEN");
  });

  it("blocks another user from deleting a tool", async () => {
    const t = convexTest(schema, modules);
    await seedUser(t, "clerk_owner");
    await seedUser(t, "clerk_other");
    const toolId = await t
      .withIdentity({ subject: "clerk_owner" })
      .mutation(api.tools.createTool, sampleTool);

    await expect(
      t.withIdentity({ subject: "clerk_other" }).mutation(api.tools.deleteTool, { toolId }),
    ).rejects.toThrow("FORBIDDEN");
  });

  it("soft-deletes and hides the tool from both lists", async () => {
    const t = convexTest(schema, modules);
    await seedUser(t, "clerk_owner");
    const owner = t.withIdentity({ subject: "clerk_owner" });
    const toolId = await owner.mutation(api.tools.createTool, sampleTool);

    await owner.mutation(api.tools.deleteTool, { toolId });

    expect(await owner.query(api.tools.listMyTools, {})).toHaveLength(0);
    expect(await t.query(api.tools.listPublicTools, {})).toHaveLength(0);
    const row = await t.run((ctx) => ctx.db.get(toolId));
    expect(row?.isActive).toBe(false);
  });
});

describe("listPublicTools", () => {
  it("returns only _id, name and category", async () => {
    const t = convexTest(schema, modules);
    await seedUser(t, "clerk_owner");
    await t.withIdentity({ subject: "clerk_owner" }).mutation(api.tools.createTool, sampleTool);

    const [item] = await t.query(api.tools.listPublicTools, {});
    expect(Object.keys(item).sort()).toEqual(["_id", "category", "name"]);
  });

  it("filters by category", async () => {
    const t = convexTest(schema, modules);
    await seedUser(t, "clerk_owner");
    const owner = t.withIdentity({ subject: "clerk_owner" });
    await owner.mutation(api.tools.createTool, sampleTool);
    await owner.mutation(api.tools.createTool, { ...sampleTool, name: "Spade", category: "garden" });

    const garden = await t.query(api.tools.listPublicTools, { category: "garden" });
    expect(garden.map((g) => g.name)).toEqual(["Spade"]);
  });
});
