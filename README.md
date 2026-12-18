# LendLoop

A neighborhood tool-lending board. Neighbors list tools they are willing to lend, request to borrow them for a date range, and receive automated notifications and overdue reminders handled by n8n.

Tagline: *Borrow what you need. Lend what you don't.*

## Stack

- **Next.js 16** (App Router) with **TypeScript** and Tailwind CSS
- **Clerk** for authentication (email code sign-in)
- **Convex** for data and all backend logic, including authorization
- **n8n** (self-hosted with Docker) for notifications and scheduled reminders
- **Vitest** with `convex-test` for backend tests

## Quick start (local)

Prerequisites: Node.js 20.9+ (tested with 24), Docker Desktop, a free Clerk account, a free Convex account.

```bash
git clone <repo-url> lendloop
cd lendloop
npm install
```

### 1. Clerk
Create an application at dashboard.clerk.com, enable **Email code** sign-in, and create a JWT template named `convex` (Configure → JWT templates → Convex). Copy the publishable and secret keys.

### 2. Environment files
Copy `.env.example` to `.env.local` for Next.js and fill the Clerk keys. Convex writes its own values into `.env.local` when you run `npx convex dev`.

For the automation secret and docker-compose, create a `.env` file in the project root (see `.env.example`):

```
AUTOMATION_SECRET=<long random string>
CONVEX_SITE_URL=<see "Choose a Convex mode" below>
DISCORD_WEBHOOK_URL=            # optional
```

Generate the secret on Windows PowerShell:
```powershell
[guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
```

### 3. Start Convex
```bash
npx convex dev
```
Follow the prompts to create or link a project. Then set the automation variables on the Convex deployment:
```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-clerk-issuer>.clerk.accounts.dev
npx convex env set AUTOMATION_SECRET <same secret as .env>
npx convex env set N8N_WEBHOOK_URL http://localhost:5678/webhook/lendloop/event
```

### 4. Start n8n
```bash
docker compose up -d
```
Open http://localhost:5678, create the owner account, then import the three files from `n8n/workflows/`, one file per workflow:

1. `01-loan-notifications.json`: activate it.
2. `02-daily-reminders.json`: activate it.
3. `03-error-alerts.json`: leave it inactive; it is used as the **Error workflow** in the Settings of the other two.

### 5. Start the app
```bash
npm run dev
```
Open http://localhost:3000.

### Choose a Convex mode

- **Local Convex (recommended for review):** Convex runs on your machine, so n8n in Docker reaches it through `host.docker.internal`. Set `CONVEX_SITE_URL=http://host.docker.internal:3211` in `.env`. No tunnel is needed.
- **Cloud Convex (for a live demo):** Convex runs in the cloud and cannot reach `localhost`. Expose n8n with a tunnel (for example `ngrok http 5678`) and set `N8N_WEBHOOK_URL` to the tunnel URL. Set `CONVEX_SITE_URL` to your deployment's `.convex.site` URL.

### Making the first admin
Sign in once so your user row exists. In the Convex dashboard, open **Data → users**, and change your `role` from `user` to `admin`. Admins see the admin panel on the dashboard.

## Try it as an admin (for reviewers)

The repository contains no shared admin password. You create your own accounts, then promote one of them:

1. Open the app at http://localhost:3000 and sign up with **Account A** (any email you control).
2. Open `/dashboard` once. This creates your row in the `users` table.
3. In the Convex dashboard, go to **Data → users**, find your row, and change `role` from `user` to `admin`.
4. Reload `/dashboard`. The **Admin** section appears at the bottom with all listings, neighbors, and loans.

To check that regular users are restricted, sign up with **Account B** (a second email) and do not promote it. Account B cannot see the admin section, and the server rejects every admin action it tries.

Roles are never granted from the browser, so the only way to become an admin is the step above.

## Tests

```bash
npm test -- --run
```

37 tests cover authentication guards, tool ownership, loan status transitions, date-overlap rules, admin-only access, webhook signing and verification, and the reminder idempotency.

## Architecture

```
Browser (Next.js)
  │  Clerk session (JWT)
  ▼
Convex functions  ──── every rule is enforced here
  │  loan status change
  ├─▶ scheduler ─▶ sendWebhook (HMAC-signed) ─▶ n8n Webhook ─▶ [Discord, optional]
  │                                                └─ failure ─▶ Error workflow
  ▲
  │  signed GET /automation/overdue          ◀─┐
  │  signed POST /automation/reminder-sent   ◀─┤  n8n Schedule trigger (daily 09:00)
```

Convex is the single source of truth. The browser never decides who may do what.

## Roles and permissions

| Action | User | Admin |
|---|---|---|
| Browse available tools (name and category only) | ✅ | ✅ |
| Create, edit, delete own tools | ✅ | ✅ |
| Request a loan | ✅ | ✅ |
| Approve, decline, mark returned (own tools only) | ✅ | ✅ on own tools |
| Cancel own pending request | ✅ | ✅ |
| Remove any listing | ❌ | ✅ |
| See all loans | ❌ | ✅ |
| Mark a user as Trusted Lender | ❌ | ✅ |

Every Convex function checks identity first, then ownership or role, then the status transition. A rejected action returns a stable error code such as `FORBIDDEN`, `OWN_TOOL`, `DATES_OVERLAP`, or `INVALID_STATUS`.

## Security and data minimization decisions

- **Authorization in the backend only.** The UI hides buttons, but every mutation and query re-checks the caller. The public tool list returns only `_id`, `name`, and `category`, with no owner data.
- **Roles are stored in Convex and cannot be set by the client.** The first admin is granted manually in the dashboard.
- **Signed webhooks.** Each request to n8n carries an HMAC-SHA256 signature over `timestamp.body`. n8n rejects requests with an invalid signature or a timestamp older than five minutes. The comparison in Convex is constant-time.
- **Signed reads from n8n.** The overdue-loans and reminder endpoints in Convex also require a valid signature.
- **Minimal payloads.** Notifications carry only the event, the loan id, the tool name, the dates, the status, and the recipient's display name. No emails, no Clerk ids, and no data about other users.
- **Idempotent write-backs.** A reminder is recorded with `reminderSentAt` only if it is empty, so retries cannot create duplicate reminders.
- **Retries and visible failures.** Convex retries a failed delivery up to three times with backoff. Every attempt is recorded in `automationLog` with its status and error, and the n8n Error workflow reports failures.
- **No secrets in the repository.** Secrets live in `.env` (git-ignored), in Convex environment variables, and in n8n's environment. The exported workflow JSON reads them with `$env` and contains none.
- **Soft deletes.** Removing a listing sets `isActive: false`, so past and future loans keep a valid reference.
- **Overlap prevention.** A loan cannot be approved if it overlaps another approved loan on the same tool. The check runs inside the approving mutation.

## Known limitations (deliberate for V1)

- Reminders are sent **once per overdue loan**. A daily repeat with a cap (for example, seven reminders) is the next step and is listed under production notes.
- Notifications go to a Discord channel or to the n8n execution log. There are no emails in V1.
- Trusted Lender is a stored flag with no effect on permissions yet.
- Approved loans cannot be cancelled by the borrower.
- The ngrok tunnel URL changes on every restart of the free plan, so `N8N_WEBHOOK_URL` must be updated after a restart.

## What I would change for production

1. **Hosting:** deploy Next.js to Vercel, run Convex on a production deployment, and run n8n on a small server behind HTTPS with its own authentication and backups.
2. **Secrets:** move secrets to a managed store, rotate the automation secret on a schedule, and use Clerk production keys.
3. **Email:** add Resend (or another provider) for real email notifications, with domain verification and templates.
4. **Reminders:** repeat daily with a cap, respect time zones per user, and add an opt-out.
5. **Audit trail:** record role changes, approvals, and removals in an append-only log, and show it to admins.
6. **Privacy and compliance:** add data export and deletion for users, a retention policy for `automationLog`, and a privacy notice before collecting any personal data beyond names.
7. **Abuse protection:** rate limits on loan requests and listing creation, and a report button for listings.
8. **Observability:** send Convex and n8n errors to Sentry or Datadog, and alert on a rising failure rate in `automationLog`.
9. **Testing:** add end-to-end tests with Playwright for the request-approve-return flow, and load-test the overlap check.
10. **Lending rules:** add a deposit or a reputation score, and let trusted lenders skip manual approval after review.

## Project layout

```
app/                 Next.js pages (public, dashboard)
components/          Client components (listings, loans, admin panel)
convex/              Schema, functions, HTTP routes, auth guards
  lib/               Shared guards, date rules, catalog rules, HMAC signing
tests/               Vitest suites per module
spec/                Specifications and the capability map
tasks/               Implementation plans
n8n/workflows/       Importable n8n workflow files (no secrets)
docker-compose.yml   Local n8n
.env.example         Environment template
```

## Demo

A short walkthrough video is available at: `<add link>`.
