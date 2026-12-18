import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { todayIso } from "./lib/loans";
import { verifyRequest } from "./lib/signing";

const http = httpRouter();

// Every automation endpoint requires a valid signature from n8n.
async function authorized(request: Request, body: string): Promise<boolean> {
  return verifyRequest({
    secret: process.env.AUTOMATION_SECRET ?? "",
    timestamp: request.headers.get("x-lendloop-timestamp"),
    signature: request.headers.get("x-lendloop-signature"),
    body,
    nowMs: Date.now(),
  });
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

http.route({
  path: "/automation/overdue",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    if (!(await authorized(request, ""))) return json({ error: "UNAUTHORIZED" }, 401);
    const loans = await ctx.runQuery(internal.automation.overdueLoans, { today: todayIso() });
    return json({ loans });
  }),
});

http.route({
  path: "/automation/reminder-sent",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.text();
    if (!(await authorized(request, body))) return json({ error: "UNAUTHORIZED" }, 401);

    let loanId: unknown;
    try {
      loanId = JSON.parse(body).loanId;
    } catch {
      return json({ error: "INVALID_JSON" }, 400);
    }
    if (typeof loanId !== "string") return json({ error: "INVALID_LOAN_ID" }, 400);

    try {
      const result = await ctx.runMutation(internal.automation.markReminderSent, { loanId });
      return json({ result });
    } catch {
      return json({ error: "NOT_FOUND" }, 404);
    }
  }),
});

export default http;
