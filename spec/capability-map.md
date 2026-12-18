# Capability Map: LendLoop

Status: approved

| Module id | Responsibility | Depends on |
|---|---|---|
| identity | Clerk sign-in, user sync to Convex, roles (admin / user) | — |
| catalog | Tool CRUD, public read-only list, category filter | identity |
| loans | Borrow requests, approve/decline, overlap prevention, mark returned, My listings / My requests / Incoming views | identity, catalog |
| admin | Remove any listing, view all loans, mark "Trusted Lender" | identity, catalog, loans |
| automation | Signed n8n webhooks, daily overdue reminders, idempotent write-backs, error workflow | loans |

Build order: identity → catalog → loans → admin, automation

Module specs: `spec/SPEC-<module-id>.md`
