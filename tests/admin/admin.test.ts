import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";

const modules = import.meta.glob("../../convex/**/*.*s");

async function setup() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => ({
    admin: await ctx.db.insert("users", { clerkId: "clerk_admin", name: "Admin", role: "admin", trustedLender: false }),
    owner: await ctx.db.insert("users", { clerkId: "clerk_owner", name: "Owner", role: "user", trustedLender: false }),
    borrower: await ctx.db.insert("users", { clerkId: "clerk_borrower", name: "Borrower", role: "user", trustedLender: false }),
  }));
  const admin = t.withIdentity({ subject: "clerk_admin" });
  const owner = t.withIdentity({ subject: "clerk_owner" });
  const borrower = t.withIdentity({ subject: "clerk_borrower" });
  const toolId = await owner.mutation(api.tools.createTool, {
    name: "Ladder",
    category: "other",
    condition: "good",
    description: "",
  });
  return { t, ids, admin, owner, borrower, toolId };
}

describe("admin access control", () => {
  it("rejects regular users on every admin function", async () => {
    const { ids, owner, toolId } = await setup();
    await expect(owner.query(api.admin.adminListUsers, {})).rejects.toThrow("FORBIDDEN");
    await expect(owner.query(api.admin.adminListAllLoans, {})).rejects.toThrow("FORBIDDEN");
    await expect(owner.mutation(api.admin.adminRemoveTool, { toolId })).rejects.toThrow("FORBIDDEN");
    await expect(
      owner.mutation(api.admin.adminSetTrustedLender, { userId: ids.borrower, trusted: true }),
    ).rejects.toThrow("FORBIDDEN");
  });
});

describe("adminRemoveTool", () => {
  it("removes another user's tool from public and owner lists", async () => {
    const { t, admin, owner, toolId } = await setup();
    await admin.mutation(api.admin.adminRemoveTool, { toolId });

    expect(await t.query(api.tools.listPublicTools, {})).toHaveLength(0);
    expect(await owner.query(api.tools.listMyTools, {})).toHaveLength(0);
  });

  it("returns NOT_FOUND when the tool row does not exist", async () => {
    const { t, admin, toolId } = await setup();
    await t.run((ctx) => ctx.db.delete(toolId));
    await expect(admin.mutation(api.admin.adminRemoveTool, { toolId })).rejects.toThrow("NOT_FOUND");
  });
});

describe("adminSetTrustedLender", () => {
  it("sets and clears the flag", async () => {
    const { t, admin, ids } = await setup();
    await admin.mutation(api.admin.adminSetTrustedLender, { userId: ids.owner, trusted: true });
    expect((await t.run((ctx) => ctx.db.get(ids.owner)))?.trustedLender).toBe(true);

    await admin.mutation(api.admin.adminSetTrustedLender, { userId: ids.owner, trusted: false });
    expect((await t.run((ctx) => ctx.db.get(ids.owner)))?.trustedLender).toBe(false);
  });
});

describe("oversight views", () => {
  it("lists all loans with tool, borrower and lender names", async () => {
    const { admin, borrower, toolId } = await setup();
    await borrower.mutation(api.loans.requestLoan, {
      toolId,
      startDate: "2099-01-10",
      endDate: "2099-01-12",
    });

    const loans = await admin.query(api.admin.adminListAllLoans, {});
    expect(loans).toHaveLength(1);
    expect(loans[0]).toMatchObject({
      toolName: "Ladder",
      borrowerName: "Borrower",
      lenderName: "Owner",
      status: "pending",
    });
  });

  it("lists users with role and trusted flag only", async () => {
    const { admin } = await setup();
    const users = await admin.query(api.admin.adminListUsers, {});
    expect(users).toHaveLength(3);
    for (const u of users) {
      expect(Object.keys(u).sort()).toEqual(["_id", "name", "role", "trustedLender"]);
    }
  });
});
