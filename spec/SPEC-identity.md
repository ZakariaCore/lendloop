# Spec: identity — V1

## Objective
Let neighbors sign in with Clerk and give every signed-in person a role stored in Convex. The role is the only source of authorization that other modules trust.

- **User:** any neighbor who wants to lend or borrow.
- **Success:** a visitor can sign in, lands on an authenticated page, and the app knows their role from Convex. A non-admin cannot obtain `admin` through the client.

## Tech Stack
- Next.js (App Router) with TypeScript, Tailwind CSS
- Clerk (`@clerk/nextjs`), email code sign-in
- Convex (`convex`, `@clerk/clerk-react` or Convex's Clerk integration)

## Commands
```
Install: npm install
Dev:     npx convex dev   (terminal 1)  and  npm run dev  (terminal 2)
Build:   npm run build
Test:    npm test -- --run
Lint:    npm run lint
```

## Project Structure
```
app/                     → Next.js routes (App Router)
app/sign-in/             → Clerk sign-in page
app/sign-up/             → Clerk sign-up page
middleware.ts            → Clerk route protection
convex/schema.ts         → Convex tables
convex/users.ts          → user sync and role reads
convex/lib/auth.ts       → shared guards (requireUser, requireAdmin)
tests/identity/          → Convex function tests
spec/                    → specs and capability map
```

## Code Style
```ts
// convex/lib/auth.ts
export async function requireUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("UNAUTHENTICATED");
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
  if (!user) throw new Error("USER_NOT_SYNCED");
  return user;
}
```
- Named exports only. Error codes are constants, not free-text messages.
- No `any`. Validate every argument with Convex `v.` validators.

## Testing Strategy
- Framework: Vitest with `convex-test`.
- Unit: guards return the right user, throw `UNAUTHENTICATED` without identity, throw `USER_NOT_SYNCED` for an unknown Clerk id.
- Security: a mutation called as `user` cannot set `role` to `admin`.
- E2E (manual for V1): sign up, sign out, sign in again, see own name.

## Boundaries
- **Always:** check the identity in Convex functions, never trust a role sent from the client, keep keys in `.env.local` and Vercel/Convex env vars.
- **Ask first:** changing the role model, adding a third role, changing the auth provider.
- **Never:** store roles in Clerk public metadata that the client can write, commit `.env` files, expose the Convex admin key to the browser.

## Success Criteria
- [ ] Signed-out visitor to `/dashboard` is redirected to `/sign-in`.
- [ ] Signed-in user has a `users` row with `role: "user"` and `trustedLender: false` after first visit.
- [ ] `requireAdmin` rejects a `user` with error `FORBIDDEN`.
- [ ] Tests for guards pass.

## Out of Scope (Deferred)
- Social login (Google, GitHub)
- Profile editing beyond name
- Account deletion flow

## Open Questions
- Admin bootstrap: set the first admin manually in the Convex dashboard (proposed) or via a seed script?
