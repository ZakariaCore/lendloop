# Spec: admin — V1

## Objective
Admins keep the platform healthy: they remove listings that break the rules, see every loan for oversight, and mark trusted lenders. Regular users have no access to any of this.

## Decisions
- An admin removes any listing with a soft delete (`isActive: false`), the same way owners do.
- `trustedLender` is a stored flag only in V1. It has no effect on permissions or the public view, so it cannot leak owner data. Its use in the UI is a later decision.
- Role changes (making someone an admin) stay manual in the Convex dashboard. No endpoint sets roles.
- Admins do not approve or decline loans on tools they do not own. Oversight is read-only for loans.

## Functions (Convex)
| Function | Type | Auth | Behaviour |
|---|---|---|---|
| `adminListUsers` | query | `requireAdmin` | Users with `_id`, `name`, `role`, `trustedLender` |
| `adminListAllLoans` | query | `requireAdmin` | Every loan with tool name, borrower name, lender name |
| `adminRemoveTool` | mutation | `requireAdmin` | Sets `isActive: false` on any tool |
| `adminSetTrustedLender` | mutation | `requireAdmin` | Sets `trustedLender` on a target user |
| `me` (existing) | query | `requireUser` | Already returns `role`, used by the UI to show the admin panel |

## Error Codes
`FORBIDDEN` (not an admin), `NOT_FOUND` (missing tool or user).

## Boundaries
- **Always:** check `requireAdmin` first in every admin function, use soft delete, validate the target exists.
- **Ask first:** giving trusted lenders any real privilege, adding a delete for users, adding an admin-initiated approval.
- **Never:** expose admin functions to non-admins even through the UI, let the client send a role, hard-delete a tool.

## Success Criteria
- [ ] Every admin function rejects a regular user with `FORBIDDEN`.
- [ ] An admin can remove another user's tool, and it disappears from public and owner lists.
- [ ] `adminListAllLoans` returns loans from all users, with names.
- [ ] `adminSetTrustedLender` changes the flag and fails for an unknown user.
- [ ] Tests for all rules pass.

## Out of Scope
- Role management UI, audit log, trusted-lender benefits, banning users.
