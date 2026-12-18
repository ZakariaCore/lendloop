import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../convex/schema";
import { internal } from "../../convex/_generated/api";
import { signRequest, verifyRequest, MAX_SKEW_MS } from "../../convex/lib/signing";

const modules = import.meta.glob("../../convex/**/*.*s");
const SECRET = "test-secret";

describe("request signing", () => {
  it("accepts a correctly signed, fresh request", async () => {
    const now = 1_000_000_000_000;
    const ts = String(now);
    const body = JSON.stringify({ hello: "world" });
    const signature = await signRequest(SECRET, ts, body);
    expect(
      await verifyRequest({ secret: SECRET, timestamp: ts, signature, body, nowMs: now }),
    ).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const now = 1_000_000_000_000;
    const ts = String(now);
    const signature = await signRequest(SECRET, ts, '{"loanId":"a"}');
    expect(
      await verifyRequest({ secret: SECRET, timestamp: ts, signature, body: '{"loanId":"b"}', nowMs: now }),
    ).toBe(false);
  });

  it("rejects a timestamp outside the allowed window", async () => {
    const sentAt = 1_000_000_000_000;
    const ts = String(sentAt);
    const body = "{}";
    const signature = await signRequest(SECRET, ts, body);
    expect(
      await verifyRequest({
        secret: SECRET,
        timestamp: ts,
        signature,
        body,
        nowMs: sentAt + MAX_SKEW_MS + 1,
      }),
    ).toBe(false);
  });

  it("rejects a wrong secret and missing headers", async () => {
    const now = 1_000_000_000_000;
    const ts = String(now);
    const signature = await signRequest("other-secret", ts, "{}");
    expect(
      await verifyRequest({ secret: SECRET, timestamp: ts, signature, body: "{}", nowMs: now }),
    ).toBe(false);
    expect(
      await verifyRequest({ secret: SECRET, timestamp: null, signature: null, body: "{}", nowMs: now }),
    ).toBe(false);
  });
});

async function seedOverdueLoan(t: ReturnType<typeof convexTest>, endDate: string) {
  return await t.run(async (ctx) => {
    const owner = await ctx.db.insert("users", { clerkId: "o", name: "Owner", role: "user", trustedLender: false });
    const borrower = await ctx.db.insert("users", { clerkId: "b", name: "Borrower", role: "user", trustedLender: false });
    const toolId = await ctx.db.insert("tools", {
      ownerId: owner,
      name: "Ladder",
      category: "other",
      condition: "good",
      description: "",
      isActive: true,
    });
    return await ctx.db.insert("loans", {
      toolId,
      borrowerId: borrower,
      lenderId: owner,
      startDate: "2000-01-01",
      endDate,
      status: "approved",
    });
  });
}

describe("overdue loans", () => {
  it("returns approved loans past their end date without a reminder", async () => {
    const t = convexTest(schema, modules);
    const loanId = await seedOverdueLoan(t, "2000-01-02");

    const overdue = await t.query(internal.automation.overdueLoans, { today: "2026-12-18" });
    expect(overdue).toHaveLength(1);
    expect(overdue[0]).toMatchObject({
      loanId,
      toolName: "Ladder",
      recipientName: "Borrower",
    });
  });

  it("ignores loans that are not yet overdue", async () => {
    const t = convexTest(schema, modules);
    await seedOverdueLoan(t, "2099-01-02");
    const overdue = await t.query(internal.automation.overdueLoans, { today: "2026-12-18" });
    expect(overdue).toHaveLength(0);
  });
});

describe("markReminderSent", () => {
  it("is idempotent: the first call sends, later calls report already", async () => {
    const t = convexTest(schema, modules);
    const loanId = await seedOverdueLoan(t, "2000-01-02");

    expect(await t.mutation(internal.automation.markReminderSent, { loanId })).toBe("sent");
    expect(await t.mutation(internal.automation.markReminderSent, { loanId })).toBe("already");

    const overdue = await t.query(internal.automation.overdueLoans, { today: "2026-12-18" });
    expect(overdue).toHaveLength(0);
  });

  it("rejects a malformed loan id", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t.mutation(internal.automation.markReminderSent, { loanId: "not-a-real-id" }),
    ).rejects.toThrow("NOT_FOUND");
  });
});
