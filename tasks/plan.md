# Plan: identity module

Spec: `spec/SPEC-identity.md`

## Tasks

- [ ] **T1: Scaffold Next.js app and set up Clerk**
  - Acceptance: `npm run dev` starts; sign-in and sign-up buttons render on the home page; Clerk keys in `.env.local` only.
  - Verify: `npx clerk doctor` passes; manual sign-up with a test email.
  - Files: `package.json`, `app/layout.tsx`, `app/page.tsx`, `app/sign-in/[[...sign-in]]/page.tsx`, `app/sign-up/[[...sign-up]]/page.tsx`, `.env.local` (user-owned, not committed).

- [ ] **T2: Add Convex and the `users` table**
  - Acceptance: `convex/schema.ts` defines `users` with `clerkId` (indexed `by_clerkId`), `name`, `role` (`user` | `admin`), `trustedLender`; `npx convex dev` syncs without errors.
  - Verify: `npx convex dev --once` succeeds.
  - Files: `convex/schema.ts`, `convex/_generated/*` (generated), `.env.local`.

- [ ] **T3: Auth guards and user sync**
  - Acceptance: `requireUser` throws `UNAUTHENTICATED` without identity and `USER_NOT_SYNCED` for unknown users; `requireAdmin` throws `FORBIDDEN` for role `user`; `ensureUser` mutation creates the row with `role: "user"` on first visit.
  - Verify: `npm test -- --run` passes all guard tests.
  - Files: `convex/lib/auth.ts`, `convex/users.ts`, `tests/identity/auth.test.ts`.

- [ ] **T4: Route protection**
  - Acceptance: signed-out visitor to `/dashboard` redirects to `/sign-in`; the proxy/middleware file matches the installed Next.js version.
  - Verify: manual check in browser while signed out and signed in.
  - Files: `proxy.ts` (Next 16+) or `middleware.ts`.

## Build order

T1 → T2 → T3 → T4. Each task is verified before the next starts.
