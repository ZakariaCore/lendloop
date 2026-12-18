import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";

const modules = import.meta.glob("../../convex/**/*.*s");

// Future dates so the START_IN_PAST rule never fires by accident.
const RANGE = { startDate: "2099-01-10", endDate: "2099-01-12" };
const OVERLAPPING = { startDate: "2099-01-11", endDate: "2099-01-15" };

async function setup() {
  const t = convexTest(schema, modules);
  await t.run((ctx) =>
    Promise.all([
      ctx.db.insert("users", { clerkId: "clerk_owner", name: "Owner", role: "user", trustedLender: false }),
      ctx.db.insert("users", { clerkId: "clerk_borrower", name: "Borrower", role: "user", trustedLender: false }),
      ctx.db.insert("users", { clerkId: "clerk_other", name: "Other", role: "user", trustedLender: false }),
    ]),
  );
  const owner = t.withIdentity({ subject: "clerk_owner" });
  const borrower = t.withIdentity({ subject: "clerk_borrower" });
  const other = t.withIdentity({ subject: "clerk_other" });
  const toolId = await owner.mutation(api.tools.createTool, {
    name: "Drill",
    category: "power-tools",
    condition: "good",
    description: "",
  });
  return { t, owner, borrower, other, toolId };
}

describe("requestLoan", () => {
  it("rejects borrowing your own tool", async () => {
    const { owner, toolId } = await setup();
    await expect(owner.mutation(api.loans.requestLoan, { toolId, ...RANGE })).rejects.toThrow("OWN_TOOL");
  });

  it("rejects a start date in the past", async () => {
    const { borrower, toolId } = await setup();
    await expect(
      borrower.mutation(api.loans.requestLoan, { toolId, startDate: "2020-01-01", endDate: "2020-01-02" }),
    ).rejects.toThrow("START_IN_PAST");
  });

  it("rejects an end date before the start date", async () => {
    const { borrower, toolId } = await setup();
    await expect(
      borrower.mutation(api.loans.requestLoan, { toolId, startDate: "2099-01-12", endDate: "2099-01-10" }),
    ).rejects.toThrow("INVALID_DATES");
  });

  it("creates a pending loan with lender taken from the tool", async () => {
    const { t, borrower, toolId } = await setup();
    const loanId = await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });
    const loan = await t.run((ctx) => ctx.db.get(loanId));
    expect(loan?.status).toBe("pending");
    expect(loan?.lenderId).not.toBe(loan?.borrowerId);
  });
});

describe("approveLoan and declineLoan", () => {
  it("only the lender can approve", async () => {
    const { borrower, toolId } = await setup();
    const loanId = await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });
    await expect(borrower.mutation(api.loans.approveLoan, { loanId })).rejects.toThrow("FORBIDDEN");
  });

  it("blocks approving a request that overlaps an approved loan", async () => {
    const { owner, borrower, other, toolId } = await setup();
    const first = await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });
    const second = await other.mutation(api.loans.requestLoan, { toolId, ...OVERLAPPING });

    await owner.mutation(api.loans.approveLoan, { loanId: first });
    await expect(owner.mutation(api.loans.approveLoan, { loanId: second })).rejects.toThrow("DATES_OVERLAP");
  });

  it("allows non-overlapping approved loans on the same tool", async () => {
    const { t, owner, borrower, toolId } = await setup();
    const first = await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });
    const later = await borrower.mutation(api.loans.requestLoan, {
      toolId,
      startDate: "2099-02-01",
      endDate: "2099-02-03",
    });
    await owner.mutation(api.loans.approveLoan, { loanId: first });
    await owner.mutation(api.loans.approveLoan, { loanId: later });

    // نتحقق من الحالة في قاعدة البيانات، لأن الدالة لا ترجع قيمة
    const loan = await t.run((ctx) => ctx.db.get(later));
    expect(loan?.status).toBe("approved");
  });

  it("declines only pending loans and only for the lender", async () => {
    const { owner, borrower, toolId } = await setup();
    const loanId = await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });
    await expect(borrower.mutation(api.loans.declineLoan, { loanId })).rejects.toThrow("FORBIDDEN");
    await owner.mutation(api.loans.declineLoan, { loanId });
    await expect(owner.mutation(api.loans.approveLoan, { loanId })).rejects.toThrow("INVALID_STATUS");
  });
});

describe("cancelLoan and markReturned", () => {
  it("lets the borrower cancel only a pending loan", async () => {
    const { owner, borrower, toolId } = await setup();
    const pending = await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });
    await borrower.mutation(api.loans.cancelLoan, { loanId: pending });

    const approvedLoan = await borrower.mutation(api.loans.requestLoan, {
      toolId,
      startDate: "2099-03-01",
      endDate: "2099-03-02",
    });
    await owner.mutation(api.loans.approveLoan, { loanId: approvedLoan });
    await expect(borrower.mutation(api.loans.cancelLoan, { loanId: approvedLoan })).rejects.toThrow(
      "INVALID_STATUS",
    );
  });

  it("marks an approved loan returned, and refuses a pending one", async () => {
    const { owner, borrower, toolId } = await setup();
    const loanId = await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });
    await expect(owner.mutation(api.loans.markReturned, { loanId })).rejects.toThrow("INVALID_STATUS");

    await owner.mutation(api.loans.approveLoan, { loanId });
    await owner.mutation(api.loans.markReturned, { loanId });
    await expect(owner.mutation(api.loans.markReturned, { loanId })).rejects.toThrow("INVALID_STATUS");
  });
});

describe("views", () => {
  it("shows borrower name only in the lender's incoming view", async () => {
    const { owner, borrower, toolId } = await setup();
    await borrower.mutation(api.loans.requestLoan, { toolId, ...RANGE });

    const incoming = await owner.query(api.loans.listIncomingRequests, {});
    expect(incoming[0].borrowerName).toBe("Borrower");

    const mine = await borrower.query(api.loans.listMyRequests, {});
    expect(mine[0]).not.toHaveProperty("borrowerName");
    expect(mine).toHaveLength(1);
  });
});
