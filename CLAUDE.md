# Electronics ERP

Internal ERP tracking components from supplier, through assembly, to the
distributor who receives the finished product. `docs/` holds the PRD, FRD,
System Design Document, API Contracts and Gaps — **those documents are the
authority**; this file summarises the parts that are easy to violate.

Current state: **M0 Foundation** (monorepo, auth, user management). M1–M5 per
the PRD release plan are not built.

## Layout

```
apps/api/   Express 5 + Prisma + Postgres. All business rules live here.
apps/web/   Next.js App Router. UI only — no business rules.
docs/       The specification. Read before changing behaviour.
```

pnpm workspaces. The spec names npm; pnpm is a deliberate, code-neutral
deviation.

## Commands

```bash
pnpm db:up            # Postgres 16 in Docker
pnpm db:migrate       # prisma migrate dev
pnpm db:seed          # first admin from SEED_ADMIN_* (idempotent)
pnpm dev              # both apps
pnpm check            # typecheck + lint, both apps
pnpm build            # both apps
```

## Auth — one cookie, no refresh token (D-08)

A single HS256 JWT in the httpOnly cookie `erp_session`, 12-hour lifetime,
`SameSite=Lax`. **There is no access/refresh token split and no refresh
endpoint.** The JWT carries only `sub`; role and `isActive` are read from the
database on every request, so a role change or deactivation applies to the very
next request (FR-AUTH-11).

- Access is **invite-only**. There is no registration endpoint or page
  (FR-AUTH-13). An admin creates users and gets a 14-character temporary
  password shown **once**.
- While `mustChangePassword` is true, only `me`, `logout` and `change-password`
  are reachable; everything else returns 403 `PASSWORD_CHANGE_REQUIRED`.
- Passwords are argon2id, minimum 10 characters.
- A stateless JWT cannot be revoked. Changing a password issues a fresh cookie
  but does **not** invalidate tokens already issued elsewhere — that needs a
  `tokenVersion` column checked in `authenticate`.

## Same-origin proxy (D-04)

The browser only ever talks to the web origin. `apps/web/next.config.ts`
rewrites `/api/v1/*` to `API_INTERNAL_URL`, which makes `erp_session`
first-party, keeps `SameSite=Lax` workable, and means production needs no CORS.
The client's Axios `baseURL` is the relative `/api/v1` — never an absolute API
URL. CORS is enabled on the API in development only.

CSRF defence is the combination of that same-origin proxy, `SameSite=Lax`,
JSON-only mutations (415 otherwise) and an `Origin` check against `WEB_ORIGIN`.

## apps/api — layer rules

```
routes → controller → service → repository
```

| Layer | Does | Never does |
|---|---|---|
| routes | paths + `authenticate`, `passwordGate`, `authorize`, `validate` | logic |
| controller | read `req.valid`, call one service, respond | Prisma, business rules |
| service | business rules, transactions, throws `AppError` | touch `req`/`res` |
| dtos | Zod schemas + inferred types | import services or repositories |
| repository | Prisma for its own module, every function takes an optional `db` | business rules |

Cross-module calls go service to service. **A module never imports another
module's repository.** ESLint enforces all four boundaries.

- Express 5 makes `req.query` read-only, so validated input lands on `req.valid`.
- Body schemas are `.strict()` and reject unknown keys. Never hand a request
  body to Prisma — map field by field.
- Envelopes: `{data, meta}` on success, `{error:{code,message,details,requestId}}`
  on failure. One error handler owns the mapping, registered last.
- The permission matrix lives only in `src/shared/permissions.ts`.
- Env is Zod-validated at boot; the process exits on bad config.
- Prisma is pinned to **7**, where the connection URL lives in
  `prisma.config.ts` and the client takes a `PrismaPg` driver adapter.
  Prisma 8 replaces `PrismaClient`/`$transaction` and does not match the spec's
  code.

## apps/web — Feature-Sliced Design

```
app/ → widgets/ → features/ → entities/ → shared/
```

**Never import upward**; ESLint enforces it. A feature importing another feature
is a violation — extract the shared part down into `entities/` or `shared/`.
The spec sketches a flatter `features/components/lib` layout; FSD is a
deliberate, agreed deviation that keeps the same separation with enforcement.

- Every component is a Server Component by default. `'use client'` goes at the
  exact interactivity boundary — never on a page or layout to satisfy a form.
- **Server-only code must not be re-exported from a barrel client code imports.**
  `entities/user/server.ts` is separate from `entities/user/index.ts` for
  exactly this reason, and server modules carry `import 'server-only'`.
- The current user is owned by **React Query** (`useAuth`, key `['auth','me']`).
  There is no Zustand store for the user — one source of truth, no drift.
- `src/proxy.ts` (Next 16's renamed middleware; the spec calls it
  `middleware.ts`) reads cookies only. It can see *whether* `erp_session`
  exists, nothing more — role and `mustChangePassword` gating happens in the
  `(app)` layout via `requireUser`/`requireRole`, and the API enforces both
  regardless.
- `cacheComponents` and `partialPrefetching` are **off** on purpose: with them
  on, a `redirect()` from a Server Component answers with a 200 shell plus a
  client-side redirect rather than a server 307. An auth gate needs the 307.
- Any client-readable value about roles is a **UI hint only**.

## Shared contracts

`apps/api/src/contracts.ts` re-exports the API's Zod DTOs, and `apps/api`
compiles them to `dist/contracts/` (`pnpm build:contracts`, run automatically
before web `dev`/`build`/`typecheck`). The web app imports
`@erp/api/contracts`, so forms validate with the server's own schemas.

Only Zod schemas and inferred types may be re-exported there — anything
touching Prisma or Express would drag the database client into the browser
bundle.

## Conventions

- Zod schemas are the single source of truth for types. Infer with `z.infer`;
  never hand-write an interface for API data.
- `schema.ts` (validation) and `types.ts` (DTOs/responses) stay separate.
- Query keys come from a `[noun]Keys` factory, never inline strings.
- Hooks return functions, not mutation objects: `{ login, isLoggingIn }`.
- Routes come from `ROUTES`; roles from the shared config. Never hardcode.
- Never invent a colour in a component. Add a token in `globals.css` and use its
  utility. Cards use a faint border, never a shadow.
- Form fields compose the `Field` wrapper so spacing and error styling are
  defined once. No raw `<input>` in a feature file.
- Mutations never auto-retry.
- Quantities are whole numbers; timestamps are UTC ISO 8601, displayed local.

## Pre-commit injection scanner

`.githooks/pre-commit` runs `scripts/check-injection.mjs` over every staged
blob. Enabled by `pnpm install` (the `prepare` script points
`core.hooksPath` at `.githooks`). **Do not disable `.githooks`.**

It exists because supply-chain and editor-injection attacks append a payload to
a build config — `postcss.config.mjs` being the usual target, since nobody
reads it and it executes on every build.

Refused anywhere: crypto-miner and wallet/RPC loaders, seed-phrase and
environment exfiltration, obfuscated payloads (long base64/hex blobs, escape
runs, `String.fromCharCode` chains, decode-then-execute), remote scripts piped
to a shell, and whitespace padding used to hide code off-screen.

Refused additionally inside a guarded config (`postcss.config.*`,
`next.config.*`, `tailwind.config.*`, `eslint.config.*`, `vite.config.ts`):
`child_process`, `eval`/`new Function`, any network call, any filesystem write.

**Size rule.** The original brief said "no payload over 500 B in a config", but
this repo's eslint configs are legitimately 1.7–2.4 KB, so a flat cap would
block every commit. The limit applies to **growth beyond a reviewed baseline**
in `scripts/config-baseline.json` — 500 B of appended payload is still caught,
and a brand-new guarded config over 500 B is refused outright. When a config
legitimately changes size, read the diff, then run `pnpm scan:baseline` and
commit the baseline change alongside it.

```bash
pnpm scan            # scan all tracked files
pnpm scan:baseline   # re-approve current config sizes
node scripts/check-injection.test.mjs   # 30 adversarial tests
```

The scanner and its test suite are exempt from the content scans — they
necessarily contain every string they search for. Both are small on purpose:
review is what protects them. A false positive is not a reason to weaken a
rule before reading the flagged lines; `git commit --no-verify` bypasses a
single commit.

## Not yet built

Master data, inventory/ledger, production batches, shipments, traceability and
the dashboard cards. The Prisma schema holds **only** `User` — the remaining
models in the System Design Document arrive with M1–M4. No tests yet; the spec
calls for Vitest + Supertest against a real Postgres, and Playwright for three
core flows.
