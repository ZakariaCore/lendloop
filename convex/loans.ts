import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import { AUTH_ERRORS, requireUser } from "./lib/auth";
import { rangesOverlap, validateRange } from "./lib/loans";
import { scheduleNotification } from "./automation";

async function getLoanOrThrow(ctx: MutationCtx, loanId: Id<"loans">): Promise<Doc<"loans">> {
  const loan = await ctx.db.get(loanId);
  if (!loan) throw new Error("NOT_FOUND");
  return loan;
}

// Sends a notification about a loan to one of its parties. Only the display name leaves Convex.
async function notifyParty(
  ctx: MutationCtx,
  loan: Doc<"loans">,
  event: string,
  status: string,
  recipientId: Id<"users">,
) {
  const [tool, recipient] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(recipientId),
  ]);
  await scheduleNotification(ctx, {
    event,
    loanId: loan._id,
    toolName: tool?.name ?? "Removed tool",
    startDate: loan.startDate,
    endDate: loan.endDate,
    status,
    recipientName: recipient?.name ?? "Unknown",
  });
}

export const requestLoan = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || !tool.isActive) throw new Error("TOOL_UNAVAILABLE");
    if (tool.ownerId === user._id) throw new Error("OWN_TOOL");

    validateRange(args.startDate, args.endDate);

    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      borrowerId: user._id,
      lenderId: tool.ownerId,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
    });
    const created = await ctx.db.get(loanId);
    if (created) await notifyParty(ctx, created, "loan.requested", "pending", tool.ownerId);
    return loanId;
  },
});

export const approveLoan = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await getLoanOrThrow(ctx, args.loanId);
    if (loan.lenderId !== user._id) throw new Error(AUTH_ERRORS.FORBIDDEN);
    if (loan.status !== "pending") throw new Error("INVALID_STATUS");

    const tool = await ctx.db.get(loan.toolId);
    if (!tool || !tool.isActive) throw new Error("TOOL_UNAVAILABLE");

    // Overlap is checked here, at approval, against every approved loan on this tool.
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_toolId", (q) => q.eq("toolId", loan.toolId))
      .collect();
    const clash = approved.some(
      (other) =>
        other.status === "approved" &&
        other._id !== loan._id &&
        rangesOverlap(loan.startDate, loan.endDate, other.startDate, other.endDate),
    );
    if (clash) throw new Error("DATES_OVERLAP");

    await ctx.db.patch(loan._id, { status: "approved" });
    await notifyParty(ctx, loan, "loan.approved", "approved", loan.borrowerId);
  },
});

export const declineLoan = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await getLoanOrThrow(ctx, args.loanId);
    if (loan.lenderId !== user._id) throw new Error(AUTH_ERRORS.FORBIDDEN);
    if (loan.status !== "pending") throw new Error("INVALID_STATUS");
    await ctx.db.patch(loan._id, { status: "declined" });
    await notifyParty(ctx, loan, "loan.declined", "declined", loan.borrowerId);
  },
});

export const cancelLoan = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await getLoanOrThrow(ctx, args.loanId);
    if (loan.borrowerId !== user._id) throw new Error(AUTH_ERRORS.FORBIDDEN);
    if (loan.status !== "pending") throw new Error("INVALID_STATUS");
    await ctx.db.patch(loan._id, { status: "cancelled" });
    await notifyParty(ctx, loan, "loan.cancelled", "cancelled", loan.lenderId);
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await getLoanOrThrow(ctx, args.loanId);
    if (loan.lenderId !== user._id) throw new Error(AUTH_ERRORS.FORBIDDEN);
    if (loan.status !== "approved") throw new Error("INVALID_STATUS");
    await ctx.db.patch(loan._id, { status: "returned" });
    await notifyParty(ctx, loan, "loan.returned", "returned", loan.borrowerId);
  },
});

// The borrower's own requests, with the tool's name for display.
export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrowerId", (q) => q.eq("borrowerId", user._id))
      .collect();

    return await Promise.all(
      loans.map(async (loan) => {
        const tool = await ctx.db.get(loan.toolId);
        return {
          _id: loan._id,
          toolName: tool?.name ?? "Removed tool",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
        };
      }),
    );
  },
});

// Requests on the caller's tools. Borrower name is shown only here, to the lender.
export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lenderId", (q) => q.eq("lenderId", user._id))
      .collect();

    return await Promise.all(
      loans.map(async (loan) => {
        const [tool, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
        ]);
        return {
          _id: loan._id,
          toolName: tool?.name ?? "Removed tool",
          borrowerName: borrower?.name ?? "Unknown",
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
        };
      }),
    );
  },
});
