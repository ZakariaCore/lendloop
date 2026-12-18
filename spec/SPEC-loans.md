# Spec: loans — V1

## Objective
A signed-in neighbor requests to borrow a listed tool for a date range. The tool's owner approves or declines. Once returned, the loan is closed. Each person can see their own requests and the requests on their tools.

## Decisions
- Statuses: `pending`, `approved`, `declined`, `cancelled`, `returned`.
- There is no `active` status. A loan is active while `approved` and the current date is within its range. Overdue means `approved`, not returned, and `endDate` is before today.
- Date ranges are inclusive, stored as `YYYY-MM-DD` strings, and checked on the server against the server's current date.
- Only the lender approves, declines, or marks a loan returned. Only the borrower can cancel a `pending` request.
- Overlap is blocked at approval time, not at request time. Two pending requests for the same dates can exist; the second one cannot be approved once the first is approved.

## Data Model
`loans` table:
- `toolId` (id of `tools`), `borrowerId` and `lenderId` (ids of `users`)
- `startDate`, `endDate` (`YYYY-MM-DD`), `status`
- `reminderSentAt` (optional, used by `automation`)
- Indexes: `by_borrowerId`, `by_lenderId`, `by_toolId`, `by_status`

Lender is copied from `tools.ownerId` at request time, so later ownership changes do not affect old loans.

## Functions (Convex)
| Function | Type | Auth | Behaviour |
|---|---|---|---|
| `requestLoan` | mutation | `requireUser` | Creates `pending` loan; rejects own tools, inactive tools, invalid dates, start in the past |
| `approveLoan` | mutation | lender | Checks no overlap with approved loans on the same tool, then sets `approved` |
| `declineLoan` | mutation | lender | Sets `declined` |
| `cancelLoan` | mutation | borrower | Sets `cancelled`, only from `pending` |
| `markReturned` | mutation | lender | Sets `returned`, only from `approved` |
| `listMyRequests` | query | `requireUser` | Loans where caller is borrower |
| `listIncomingRequests` | query | `requireUser` | Loans where caller is lender, includes borrower name |

## Error Codes
`INVALID_DATES`, `START_IN_PAST`, `OWN_TOOL`, `TOOL_UNAVAILABLE`, `DATES_OVERLAP`, `INVALID_STATUS`, `FORBIDDEN`, `NOT_FOUND`.

## Boundaries
- **Always:** derive borrower and lender from identity, check status transitions on the server, check overlap inside the same mutation that approves.
- **Ask first:** allowing borrowers to mark returns, adding an `active` status, cancelling an approved loan.
- **Never:** let the client set `status`, `borrowerId`, or `lenderId`; expose a borrower's contact details to anyone except the lender of that loan.

## Success Criteria
- [ ] Borrowing your own tool is rejected (`OWN_TOOL`).
- [ ] A start date in the past is rejected.
- [ ] Approving a loan that overlaps an approved loan on the same tool fails (`DATES_OVERLAP`).
- [ ] Only the lender can approve, decline, or mark returned (`FORBIDDEN` otherwise).
- [ ] Only the borrower can cancel, and only while pending.
- [ ] Invalid transitions fail (e.g., returning a pending loan).
- [ ] Incoming view shows borrower name only to the lender.
- [ ] Tests for all rules pass.

## Out of Scope
- Payments, deposits, messages between users, calendar UI (a simple date input is enough), automatic approval.
