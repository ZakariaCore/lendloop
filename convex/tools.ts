import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { AUTH_ERRORS, requireUser } from "./lib/auth";
import { CATEGORIES, CONDITIONS, validateText } from "./lib/catalog";

export const createTool = mutation({
  args: {
    name: v.string(),
    category: CATEGORIES,
    condition: CONDITIONS,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    validateText(args.name, args.description);

    return await ctx.db.insert("tools", {
      ownerId: user._id,
      name: args.name.trim(),
      category: args.category,
      condition: args.condition,
      description: args.description,
      isActive: true,
    });
  },
});

export const updateTool = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.optional(v.string()),
    category: v.optional(CATEGORIES),
    condition: v.optional(CONDITIONS),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || !tool.isActive) throw new Error("NOT_FOUND");
    if (tool.ownerId !== user._id) throw new Error(AUTH_ERRORS.FORBIDDEN);

    const name = args.name ?? tool.name;
    const description = args.description ?? tool.description;
    validateText(name, description);

    await ctx.db.patch(args.toolId, {
      name: name.trim(),
      description,
      category: args.category ?? tool.category,
      condition: args.condition ?? tool.condition,
    });
  },
});

// Soft delete: keeps the row so future loans can still reference it.
export const deleteTool = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("NOT_FOUND");
    if (tool.ownerId !== user._id) throw new Error(AUTH_ERRORS.FORBIDDEN);

    await ctx.db.patch(args.toolId, { isActive: false });
  },
});

export const listMyTools = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", user._id))
      .collect();
    return tools.filter((t) => t.isActive);
  },
});

// Public: exposes only _id, name and category. No owner data.
export const listPublicTools = query({
  args: { category: v.optional(CATEGORIES) },
  handler: async (ctx, args) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_isActive", (q) => q.eq("isActive", true))
      .collect();

    return tools
      .filter((t) => !args.category || t.category === args.category)
      .map((t) => ({ _id: t._id, name: t.name, category: t.category }));
  },
});
