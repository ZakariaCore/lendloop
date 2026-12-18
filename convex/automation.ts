import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { signRequest } from "./lib/signing";

const MAX_ATTEMPTS = 3;

export type NotificationEvent = {
  event: string;
  loanId: Id<"loans">;
  toolName: string;
  startDate: string;
  endDate: string;
  status: string;
  recipientName: string;
};

// Called from loan mutations. The write and the notification commit together;
// delivery happens in an action so a slow or failed webhook never blocks the user.
export async function scheduleNotification(ctx: MutationCtx, payload: NotificationEvent) {
  await ctx.scheduler.runAfter(0, internal.automation.sendWebhook, {
    eventId: `${payload.loanId}:${payload.status}`,
    kind: "outbound",
    payload,
  });
}

export const sendWebhook = internalAction({
  args: {
    eventId: v.string(),
    kind: v.union(v.literal("outbound"), v.literal("reminder")),
    payload: v.any(),
  },
  handler: async (ctx, args) => {
    const url = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.AUTOMATION_SECRET;
    if (!url || !secret) {
      await ctx.runMutation(internal.automation.logAttempt, {
        eventId: args.eventId,
        kind: args.kind,
        status: "failed",
        error: "MISSING_CONFIG",
      });
      return;
    }

    const body = JSON.stringify({ ...args.payload, eventId: args.eventId });
    let lastError = "unknown";

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const timestamp = String(Date.now());
        const signature = await signRequest(secret, timestamp, body);
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-lendloop-timestamp": timestamp,
            "x-lendloop-signature": signature,
          },
          body,
        });
        if (res.ok) {
          await ctx.runMutation(internal.automation.logAttempt, {
            eventId: args.eventId,
            kind: args.kind,
            status: "sent",
          });
          return;
        }
        lastError = `HTTP ${res.status}`;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
      if (attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
      }
    }

    // Never fail silently: the failure is recorded for the Error workflow to read.
    await ctx.runMutation(internal.automation.logAttempt, {
      eventId: args.eventId,
      kind: args.kind,
      status: "failed",
      error: `${lastError} after ${MAX_ATTEMPTS} attempts`,
    });
  },
});

export const logAttempt = internalMutation({
  args: {
    eventId: v.string(),
    kind: v.union(v.literal("outbound"), v.literal("reminder")),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("automationLog", { ...args, createdAt: Date.now() });
  },
});

// Approved loans whose end date has passed and that have not been reminded yet.
export const overdueLoans = internalQuery({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const overdue = approved.filter(
      (loan) => loan.endDate < args.today && loan.reminderSentAt === undefined,
    );

    return await Promise.all(
      overdue.map(async (loan) => {
        const [tool, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.borrowerId),
        ]);
        return {
          loanId: loan._id,
          toolName: tool?.name ?? "Removed tool",
          recipientName: borrower?.name ?? "Unknown",
          endDate: loan.endDate,
        };
      }),
    );
  },
});

// Idempotent: the first call sets reminderSentAt, later calls return "already".
export const markReminderSent = internalMutation({
  args: { loanId: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("loans", args.loanId);
    if (!id) throw new Error("NOT_FOUND");
    const loan = await ctx.db.get(id);
    if (!loan) throw new Error("NOT_FOUND");
    if (loan.reminderSentAt !== undefined) return "already" as const;

    await ctx.db.patch(loan._id, { reminderSentAt: Date.now() });
    await ctx.db.insert("automationLog", {
      eventId: `reminder:${loan._id}:${loan.endDate}`,
      kind: "reminder",
      status: "sent",
      createdAt: Date.now(),
    });
    return "sent" as const;
  },
});
