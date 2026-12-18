import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { CATEGORIES, CONDITIONS } from "./lib/catalog";
import { LOAN_STATUS } from "./lib/loans";

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    name: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
    trustedLender: v.boolean(),
  }).index("by_clerkId", ["clerkId"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: CATEGORIES,
    condition: CONDITIONS,
    description: v.string(),
    isActive: v.boolean(),
  })
    .index("by_ownerId", ["ownerId"])
    .index("by_isActive", ["isActive"]),

  loans: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    lenderId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: LOAN_STATUS,
    reminderSentAt: v.optional(v.number()),
  })
    .index("by_borrowerId", ["borrowerId"])
    .index("by_lenderId", ["lenderId"])
    .index("by_toolId", ["toolId"])
    .index("by_status", ["status"]),

  automationLog: defineTable({
    eventId: v.string(),
    kind: v.union(v.literal("outbound"), v.literal("reminder")),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_eventId", ["eventId"]),
});
