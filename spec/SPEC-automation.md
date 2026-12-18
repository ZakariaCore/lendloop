# Spec: automation — V1 (n8n integration)

## Objective
Loan events reach n8n so the right person is notified, and overdue loans get one reminder each per day, all without manual work. Every failure is visible; nothing fails silently.

## Architecture
```
Convex mutation (loan status change)
  └─ scheduler → action sendWebhook ──HMAC-signed POST──▶ n8n Webhook ──▶ Discord (notify)
                                                             └─ on error ──▶ Error workflow ──▶ Discord (alert)

n8n Schedule (daily 09:00)
  ├─ GET  /automation/overdue          (Convex HTTP, HMAC-signed by n8n)  ──▶ list of overdue loans
  └─ POST /automation/reminder-sent    (Convex HTTP, HMAC-signed by n8n)  ──▶ set reminderSentAt once
     └─ notifies the borrower through Discord
```

## Decisions
- **Notification channel:** a Discord webhook (free). Recipients are identified by display name, because V1 does not store emails. This keeps personal data minimal.
- **Payload:** only what the workflow needs: `event`, `loanId`, `toolName`, `startDate`, `endDate`, `status`, `recipientName`, `timestamp`. No ids of other users, no clerkIds.
- **Signing:** HMAC-SHA256 over `timestamp + "." + body`, header `x-lendloop-signature`, with `x-lendloop-timestamp`. The receiver rejects a timestamp older than 5 minutes.
- **Idempotency:** each outbound event has `eventId = loanId:status`. Reminder write-back sets `reminderSentAt` only if it is empty, so retries cannot create a second reminder.
- **Retries:** the Convex action retries up to 3 times with backoff. n8n HTTP nodes retry 2 times.
- **Failure visibility:** every delivery attempt writes to an `automationLog` table (`sent` or `failed`, with error text). An n8n Error workflow posts to a separate Discord channel.
- **Daily reminders:** driven by n8n's Schedule Trigger, not by Convex cron, so the schedule is visible in the workflow.
- **Local n8n:** Convex runs in the cloud and cannot reach `localhost`. For development, n8n is exposed through a tunnel (ngrok or cloudflared), and its public URL goes into Convex env.

## Data Model
- `loans.reminderSentAt` (already in schema)
- `automationLog` table: `eventId`, `kind` (`outbound` | `reminder`), `status` (`sent` | `failed`), `error` (optional), `createdAt`
- Index: `by_eventId` on `["eventId"]`

## Functions (Convex)
| Function | Type | Auth | Behaviour |
|---|---|---|---|
| `sendWebhook` | internal action | scheduled only | Signs and posts one event with up to 3 retries, logs result |
| `overdueLoans` | HTTP GET | HMAC from n8n | Approved loans with `endDate < today` and no `reminderSentAt` |
| `markReminderSent` | HTTP POST | HMAC from n8n | Sets `reminderSentAt` if empty, returns `already` otherwise |

Loan mutations (`requestLoan`, `approveLoan`, `declineLoan`, `cancelLoan`, `markReturned`) schedule `sendWebhook` after the status change is saved.

## Environment Variables
| Name | Where | Purpose |
|---|---|---|
| `N8N_WEBHOOK_URL` | Convex env | Public URL of the n8n webhook |
| `AUTOMATION_SECRET` | Convex env and n8n credential | Shared HMAC secret, never in code or exported JSON |
| `DISCORD_WEBHOOK_URL` | n8n credential only | Discord channel for notifications |

## Boundaries
- **Always:** verify the signature and timestamp before reading the body, use the same signing function on both sides, log every attempt.
- **Ask first:** storing emails in Convex, switching notification channel, changing the reminder schedule.
- **Never:** put secrets in the repo, in workflow JSON, or in logs; send clerkIds or other users' data in payloads; retry without the same `eventId`.

## Success Criteria
- [ ] A loan request sends one signed event to n8n, and the lender is notified.
- [ ] A tampered body or an old timestamp is rejected (401).
- [ ] The overdue endpoint returns only approved, overdue loans without a reminder.
- [ ] Calling `markReminderSent` twice creates one reminder, and the second call returns `already`.
- [ ] A failed delivery appears in `automationLog` with status `failed`, and the Error workflow posts to Discord.
- [ ] Workflow JSON files contain no secrets (checked by search before commit).
- [ ] Tests for signing, verification, idempotency, and the overdue filter pass.

## Deliverables in the Repo
- `docker-compose.yml` for local n8n
- `n8n/workflows/*.json` (notification, daily reminders, error workflow), exported without credentials
- README section covering setup, env variables, and the tunnel step

## Out of Scope
- Email delivery, SMS, Slack, production hosting of n8n, a UI for the automation log.
