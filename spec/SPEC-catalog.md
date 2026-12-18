# Spec: catalog — V1

## Objective
Signed-in neighbors list the tools they are willing to lend, edit or retire them, and everyone can browse what is available. Public visitors see only name and category.

## Decisions
- Categories are a fixed list: `power-tools`, `garden`, `kitchen`, `camping`, `other`.
- Conditions are a fixed list: `like-new`, `good`, `fair`.
- Deleting a listing is a soft delete (`isActive: false`), so future loans keep their reference.
- The first admin is set manually in the Convex dashboard.

## Data Model
`tools` table:
- `ownerId` (id of `users`), `name` (1–80 chars), `category`, `condition`, `description` (0–500 chars), `isActive` (boolean)
- Indexes: `by_ownerId` on `["ownerId"]`, `by_isActive` on `["isActive"]`

## Functions (Convex)
| Function | Type | Auth | Behaviour |
|---|---|---|---|
| `createTool` | mutation | `requireUser` | Creates an active tool owned by the caller |
| `updateTool` | mutation | owner only | Edits fields of the caller's own tool |
| `deleteTool` | mutation | owner only | Sets `isActive: false` |
| `listMyTools` | query | `requireUser` | Caller's active tools |
| `listPublicTools` | query | none | Active tools, optional category filter, returns `_id`, `name`, `category` only |

## Boundaries
- **Always:** check ownership inside Convex, validate lengths and enums with `v.` validators, return only public fields from `listPublicTools`.
- **Ask first:** adding categories, adding images.
- **Never:** return `ownerId` or any owner data from public queries, let the client send `ownerId`.

## Success Criteria
- [ ] `createTool` sets `ownerId` from the verified identity, not from arguments.
- [ ] A user cannot update or delete another user's tool (error `FORBIDDEN`).
- [ ] `deleteTool` hides the tool from both public and personal lists.
- [ ] `listPublicTools` output has exactly `_id`, `name`, `category`.
- [ ] Category filter returns only matching active tools.
- [ ] Tests for all rules pass.

## Out of Scope
- Images, ratings, availability calendar (availability comes with `loans`).
