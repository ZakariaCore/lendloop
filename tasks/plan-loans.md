# Plan: loans module

Spec: `spec/SPEC-loans.md`

- [ ] **L1: Schema and helpers.** `loans` table with indexes `by_borrowerId`, `by_lenderId`, `by_toolId`, `by_status`. Date helpers: validate `YYYY-MM-DD`, check overlap, compare with today.
  - Verify: `npx convex dev` reports functions ready.
- [ ] **L2: Request and decide.** `requestLoan`, `approveLoan`, `declineLoan`, `cancelLoan`, `markReturned`, with ownership and status checks.
  - Verify: tests for OWN_TOOL, START_IN_PAST, INVALID_DATES, FORBIDDEN, INVALID_STATUS, DATES_OVERLAP pass.
- [ ] **L3: Views.** `listMyRequests` (borrower) and `listIncomingRequests` (lender, includes borrower name).
  - Verify: tests confirm borrower name is returned only through the incoming view.
- [ ] **L4: UI.** "My requests" and "Incoming requests" on the dashboard, with approve, decline, cancel, and returned actions.
  - Verify: manual check in two browser profiles.

Build order: L1 → L2 → L3 → L4. Tests are written with each step.
