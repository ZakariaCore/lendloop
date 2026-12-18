import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../convex/schema";
import { requireAdmin, requireUser } from "../../convex/lib/auth";

const modules = import.meta.glob("../../convex/**/*.*s");

describe("requireUser", () => {
  it("throws UNAUTHENTICATED without an identity", async () => {
    const t = convexTest(schema, modules);
    await expect(t.run((ctx) => requireUser(ctx))).rejects.toThrow("UNAUTHENTICATED");
  });

  it("throws USER_NOT_SYNCED for an unknown Clerk user", async () => {
    const t = convexTest(schema, modules).withIdentity({ subject: "clerk_unknown" });
    await expect(t.run((ctx) => requireUser(ctx))).rejects.toThrow("USER_NOT_SYNCED");
  });

  it("returns the synced user", async () => {
    const t = convexTest(schema, modules).withIdentity({ subject: "clerk_1" });
    await t.run((ctx) =>
      ctx.db.insert("users", {
        clerkId: "clerk_1",
        name: "Sara",
        role: "user",
        trustedLender: false,
      }),
    );
    const user = await t.run((ctx) => requireUser(ctx));
    expect(user.name).toBe("Sara");
  });
});

describe("requireAdmin", () => {
  it("throws FORBIDDEN for a regular user", async () => {
    const t = convexTest(schema, modules).withIdentity({ subject: "clerk_2" });
    await t.run((ctx) =>
      ctx.db.insert("users", {
        clerkId: "clerk_2",
        name: "Omar",
        role: "user",
        trustedLender: false,
      }),
    );
    await expect(t.run((ctx) => requireAdmin(ctx))).rejects.toThrow("FORBIDDEN");
  });

  it("allows an admin", async () => {
    const t = convexTest(schema, modules).withIdentity({ subject: "clerk_3" });
    await t.run((ctx) =>
      ctx.db.insert("users", {
        clerkId: "clerk_3",
        name: "Admin",
        role: "admin",
        trustedLender: false,
      }),
    );
    const admin = await t.run((ctx) => requireAdmin(ctx));
    expect(admin.role).toBe("admin");
  });
});
