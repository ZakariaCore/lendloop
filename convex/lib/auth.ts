import type { MutationCtx, QueryCtx } from "../_generated/server";

export const AUTH_ERRORS = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  USER_NOT_SYNCED: "USER_NOT_SYNCED",
  FORBIDDEN: "FORBIDDEN",
} as const;

export async function requireUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error(AUTH_ERRORS.UNAUTHENTICATED);

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
  if (!user) throw new Error(AUTH_ERRORS.USER_NOT_SYNCED);

  return user;
}

export async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const user = await requireUser(ctx);
  if (user.role !== "admin") throw new Error(AUTH_ERRORS.FORBIDDEN);
  return user;
}
