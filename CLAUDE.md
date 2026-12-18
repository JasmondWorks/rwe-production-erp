# Electronics ERP

Internal ERP tracking electronic components from the manufacturer and supplier
they came from, through assembly, to the finished unit. `docs/` holds the PRD,
FRD, System Design Document, API Contracts and Gaps — read them for background,
but **where they disagree with this file, this file wins**: the system has been
deliberately narrowed since they were written (see "Scope" below).

## Scope — two flows, and the master data they need

Everything here exists to serve exactly two things:

1. **Add to inventory.** One received shipment at a time: supplier and dates,
   then any number of component batches. A component batch is one component
   from one manufacturer and lot, in one or more bags of possibly different
   quantities. Each batch gets a printed code (`CB-2026-0042`), shown on every
   one of its bags' labels; the shipment gets `RS-2026-0007`. Manufacturer and
   supplier are required.
2. **Run a production batch.** Pick a product, then pick the exact batch each
   BOM line draws from. Close out a sub-batch to mint ONE id (`PB-2026-0007-A`)
   shared by every unit in it, with an immutable snapshot of which batch
   fed which component.

Around those sit the master-data screens they depend on — categories,
components, manufacturers, suppliers, products with their BOM — plus stock,
trace and a dashboard carrying **only** intake, low-stock, active-run and
finished-output figures.

**Deliberately removed, not missing:** outbound shipments, shipment lines and
distributors. Do not reintroduce them to "complete" a pattern — their absence
is the design. Older `docs/` text still describes them. `ReceivedShipment` is
unrelated: it only groups the batches that arrived together, and the supplier
stays on the batch so traces do not depend on it.

**Storage** is three tables, `Rack` > `Location` > `Bin`, each rack in one area.
A component points at its ready-to-use place in the ASSEMBLY_HALL, where one
bin holds one active component; a batch points at its place in the STORE. The
API takes and returns names, and `storageService.resolve` creates new ones.

**Category fields are all `select`.** `closeOpenFields` in `catalogue.ts`
rewrites every `number`/`text` field into a `select` over the values the
catalogue actually uses, because a free input is how one voltage rating becomes
"50", "50V" and "50 V". Fields already declared `select` keep their curated
options — those deliberately include choices no seeded part uses yet. A field
no component fills stays open, since a select needs at least one option. The
option cap is 60, not 40: the diode reverse-voltage ladder sits at exactly 40.

Because the type no longer says so, the components table decides numeric
right-alignment by asking whether every option parses as a number.

**Category fields.** `Category.fields` lists the extra inputs the add-component
form shows for that category; their values live in `Component.attributes` by
field key, which never changes once created. SKUs are generated from category,
value and package (`components/sku.ts`) — note it keys on **value and package,
not name**, so two parts differing only by name collide; `seed-components.ts`
fails loudly on that rather than silently updating the first one.

## The system catalogue — axes, not parts

`prisma/catalogue.ts` holds 12 categories and the **axes a component is
composed from**: names, values, packages and one closed list per rating.
`pnpm db:seed:components` writes those 12 category rows and **no components at
all**.

It used to enumerate ~1,500 finished parts. That can never be complete: across
these categories the cross-product of value, package and every rating is about
**20.8 million** combinations, so whichever variants are written down, the one
somebody needs is the one missing — which is exactly how it failed, with one
power rating per package and no way to ask for another. Storing the axes makes
every valid combination reachable, and a `Component` row exists only once
someone has composed one.

Two consequences worth knowing:

- **There is no catalogue/in-use split any more.** Every component row is one
  somebody chose, so the Catalogue tab, the `inUse` filter, the retirement pass
  and `COMPONENT_IN_USE` are all gone — the dashboard counts active components
  again, as it did before the seeded catalogue existed.
- **`Component.isSystem` is gone too**, along with the SYSTEM_RECORD guard on
  components. Nothing creates a system component any more. A seeded row that
  survived the cleanup did so because history references it or someone binned
  it, and is now an ordinary component, which is what it always was in
  practice. `Category.isSystem` is unaffected and still locks a seeded
  category's name, fields and option sets.

**Passive values are still generated, not listed.** Resistors, capacitors and
inductors come in the IEC 60063 preferred series (`E6`/`E12`/`E24`), expanded
by `series()` and formatted by `ohms`, `farads` and `henries`. Hand-listing
decades is how gaps appear.

**The axes are deliberately independent.** Nothing stops pairing an 0603 with a
1 W rating, which no manufacturer makes. Encoding each maker's real
combinations is the 20-million-row problem again, and an ERP records what was
actually bought rather than policing what could exist.

**An empty option list means unconstrained, and both sides must agree on
that.** Only the seed writes axes, so every user-made category starts with
none; `assertComposable` skips a list of length zero, and the add and edit
forms fall back to a text input rather than rendering an empty dropdown. Get
this wrong in the UI alone and a user-made category becomes impossible to add a
component to. `CategoriesPanel` still has no way to EDIT the option lists —
until it does, a hand-made category stays free-text.

**Option sets live in the database, not the frontend.** A dropdown stops
someone typing "50 V" in the UI, but nothing stops a request doing it
directly — `componentsService.assertComposable` rejects a value or package
outside the category's own lists, and `checkAttributes` does the same for
ratings. One free-text value is all it takes for the same rating to exist three
ways. An empty option list means unconstrained, which is where a user-made
category starts.

A `CategoryField` marked `inSku` says the field distinguishes one part from
another with the same value and package; `skuVariant` feeds it into `buildSku`,
giving `RES-10K-0603-1PCT` beside `RES-10K-0603-5PCT`. `segment()` maps `%` to
`PCT`, which it previously stripped as punctuation.

`isSystem` on a CATEGORY means its name, fields and option sets are read-only,
enforced in the service layer as 409 `SYSTEM_RECORD`. There is no such flag on
a component.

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
pnpm db:seed:components  # the system catalogue (additive, idempotent)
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

## apps/web — Jasmond Feature-Sliced Design

The seven `jasmond-*` skills are the architecture source of truth. Read the one
matching your task before creating any file.

```
app/ → views/ → widgets/ → features/ → entities/ → shared/
```

**Never import upward**; ESLint enforces every boundary. A feature importing
another feature is a violation — extract the shared part down into `entities/`
or `shared/`.

There is **no `src/`** — `@/*` maps to the app root. `middleware.ts` sits at the
app root, not inside `app/`.

### The three single entry points

- **`shared/ui/input.tsx`** is THE polymorphic input; it switches on `type`.
  There is no `SelectField`/`CheckboxField`/`TextareaField` — adding a control
  means adding a **branch here**, not a sibling component.
- **`shared/ui/input-group.tsx`** is the only thing a feature imports for a
  form field. It owns label, `error`, `helpText` and the password checklist.
  Never hand-roll `Label` + control + error paragraph.
- **`shared/ui/modal.tsx`** is THE modal (default export). `dialog.tsx` is
  internal to it, and ESLint blocks importing it from any other layer.
  `ConfirmationModal` already exists — a second "are you sure?" is a duplicate.

**Components and Catalogue are two tabs, not one list with a filter.** The
seeded catalogue is ~950 parts with no stock by definition, so shown together
the working list opened on hundreds of parts nobody had handled and every
catalogue row read as understocked inventory — the dashboard counted all ~950
as low stock, because `onHand 0 <= reorderLevel`. `ComponentsPanel` takes a
`scope` of `in-use` or `catalogue`; the only query difference is the `inUse`
flag.

"In use" is defined once, in `shared/db/component-in-use.ts`, as a `Prisma.Sql`
fragment: has stock, or was added here, or has an assembly-hall bin, or an
active product's BOM names it. It lives in `shared/` because the components
list and the dashboard both need it and **a module never imports another
module's repository**. It refers to the Component table as `c`, so any query
embedding it must use that alias, and it tests stock with its own `EXISTS`
rather than a joined subquery so it stays usable from any query.

The components table is **tabbed by category** (`?category=<name>`, matched by
name so the URL reads). On `All` a row's extra inputs can only be shown
flattened into one "Properties" cell, since each row's category asks for
different ones; on a category tab the **first two** category fields become real
columns and the rest stay in Properties. Attribute column keys are prefixed
`attr:` so a field keyed "name" cannot collide with the column above it.

Only the first two because five fields meant eighteen columns. Auto-hiding
columns whose values are all identical is the tempting alternative and is
worse: it computes per page, so columns appear and vanish as you paginate.
Placement is one `formatPlacement` cell rather than three columns, mounting
rides with the package, and name and value share one Component cell — at 426
resistors the Name column repeated "Chip resistor" 169 times.

Typography comes from `shared/ui/typography.tsx` (`H1`–`H6`, `P`, `Lead`,
`Muted`). A raw `<h1>`/`<p>` in a feature means the next type-scale change
misses it.

### Data layer

```
shared/lib/api-client.ts   "use server" — the ONLY HTTP caller
  → entities/<noun>/api/<noun>.actions.ts   "use server" + withSafeAction
  → shared/api/server-action-hooks.ts | createResourceHooks
  → entities/<noun>/model/use<Noun>.ts      the only thing components import
```

A component never calls `apiClient`, a Server Action, `axios` or `fetch` — it
calls a hook. Hooks return functions and flags, not mutation objects.

**`api-client.ts` is `import "server-only"`, not `"use server"`** — a
deliberate deviation from `jasmond-api-layer`, found by a security review.
`"use server"` makes every export in a module a browser-callable RPC endpoint;
on a function whose job is "authenticated request to any path with any
headers" that is a generic authenticated proxy, and this client forges the
`origin` header the API's CSRF check validates. `server-only` enforces the
skill's own rule ("only Server Actions call it") at build time and costs
nothing, since both callers are already `"use server"` modules.

The exposed action surface is therefore exactly two modules:
`entities/user/api/user.actions.ts` and `shared/auth/session.ts`. Keep it that
way — check with:

```bash
grep -rl 'use server' entities features shared app |
  xargs -I{} sh -c 'head -1 {} | grep -q "^\"use server\"" && echo {}'
```

`apiClient` also validates `endpoint` against `/^\/[A-Za-z0-9/_-]*$/` and
allowlists caller headers, so `cookie`, `origin`, `authorization` and `host`
stay owned by the function rather than by its caller.

Types are hand-written interfaces; **Zod is for form validation, not for
parsing responses**. `shared/api/types.ts` owns the envelopes, which are the
ERP API's documented `{data, meta}` / `{error:{code,message,details,requestId}}`
rather than the reference project's `ApiResponse`.

### Tokens

Semantic roles in `app/globals.css`, mapped through `@theme inline`. The
palette is **dark-first**: `:root`/`.dark` carry dark values and `.light`
overrides. Never hardcode a colour, and never reach for a stock Tailwind
palette class — add a token and use its utility. No shadows; depth is
`--card-fill` + `--card-line`.

### State ownership

| Concern | Owner |
|---|---|
| Initial page data, no post-load interaction | Server Component `await` |
| Server data with filter/pagination/polling | React Query via a data-layer hook |
| Page, filters, search, active tab | URL via `nuqs` |
| Identity | `useAuth()` |
| Cross-component client state | Zustand, one store per domain |
| Modal open/close, wizard step | `useState` |

### Deviations from the skills, and why

1. **Auth is one cookie, not two.** `jasmond-auth` has the Next server write
   `accessToken` + `refreshToken`. This backend issues its own httpOnly
   `erp_session` (12h, no refresh token — D-08), so `apiClient` forwards that
   cookie rather than writing any, and there is no `/api/refresh`. The house
   *shape* is intact: one HTTP caller, Server Actions, `AuthProvider`,
   middleware gating.
2. **Identity comes from `GET /auth/me`, not a decoded token.** `erp_session`
   carries only `sub` and a token version; role and `mustChangePassword` are
   read from the database every request by design (FR-AUTH-11), which is what
   makes a deactivation take effect immediately. The read lives in
   `shared/auth/session.ts` so `shared/` stays dependency-free —
   `entities/user` owns user *management*, a separate concern.
3. **`AuthProvider` is seeded from the server** via `initialUser` from the root
   layout. Gating all children on a client-side bootstrap renders a loader on
   the server and makes every page client-only, which breaks the server-first
   rule.
4. **Middleware gates on cookie presence only.** It cannot decode `erp_session`
   for claims, so role and password-change gating happen in the `(in-app)`
   layout, which can `await` the session. The API authorises every request
   regardless.
5. **`middleware.ts`, not `proxy.ts`.** Next 16 renamed it and warns on build;
   the skill specifies `middleware.ts`, so that name stays.

### The verification gate

Run all four — `build` catches what `tsc` cannot (prerender failures, missing
`<Suspense>` boundaries):

```bash
pnpm typecheck && pnpm lint && pnpm build && pnpm test
```

Primitives carry a colocated `*.test.tsx` and `*.stories.tsx`. Stories are
type-checked now and become browser tests once `@storybook/addon-vitest` is
wired.

### `/design` — the component reference

`views/DesignSystem.tsx`, served at `/design`. Renders every token, every
`Input` `type` branch, all four `InputGroup` render paths, Modal and
`ConfirmationModal`, the Table in its loading/empty/error states, and the type
scale. Public in development, `notFound()` in production.

Use it when adding a component: if the thing you need is already on that page,
build on it instead of writing a sibling. Tokens fail silently, so after adding
one, confirm its utility appears here rather than assuming.

**Do not add an `index.ts` to `shared/ui/Modal/`.** On a case-insensitive
filesystem the specifier `@/shared/ui/Modal` is ambiguous with
`@/shared/ui/modal` and TypeScript resolves it to `modal.tsx`. Import
`@/shared/ui/Modal/Modals/ConfirmationModal` directly.

## Part lookup — optional, and never load-bearing

`MOUSER_SEARCH_API_KEY` switches on `/api/v1/parts/search`, which looks a part up by
number and pre-fills the compose form. **It is optional on purpose.** Receiving
a delivery cannot wait on a third party, so with no key the endpoint answers
503 `LOOKUP_UNAVAILABLE`, the UI hides the field, and composing by hand works
exactly as before. Every failure path — no key, timeout, 429, Mouser's habit of
returning errors inside a 200 — lands on the same message: compose it by hand.

The quota is **1,000 calls a day and 30 a minute for the whole site**, so this
searches on submit, never as you type, and asks for ten results. It is gated on
`MANAGE_COMPONENTS` rather than view: a lookup is a step in creating a
component, and a read-only account should not be able to drain the budget.

`mouser.mapping.ts` is a pure function with its own tests, because it is the
part most likely to be wrong — Mouser's category names are prose and its
attribute units vary by manufacturer. The original `\bled\b` rule matched
nothing, since every Mouser category is plural ("Standard LEDs - SMD"), which
is what the tests caught first.

A live call against the configured key turned up a bigger gap: on a standard
Search API key, `ProductAttributes` carries only packaging facts (`Packaging`,
`Standard Pack Qty`) — resistance, tolerance, power, voltage and package are
not there at all, on either the keyword or the part-number endpoint. They ARE
in `Description`, loosely formatted and ordered differently per category, so
`parseDescription` extracts them from there and only fills in what structured
attributes did not already supply. A richer account tier would still win,
since structured data is tried first.

A plain "voltage rating" also means a different field per category — `v_max`
on a transistor, `vr` on a diode, `voltage` as-is on a capacitor — and
`applySuggestion` only ever reads `part.attributes[field.key]`, so a value
under the wrong key is wasted rather than wrong. `remapVoltage` moves it onto
the field the category actually uses, and drops it outright for a category
known to have none (a resistor has no voltage rating) rather than leaving a
dead guess under a key nothing reads.

A suggestion is only ever pre-filled **if the category already offers that
exact value**. Anything else is left blank for a person to choose: a value
outside the option set cannot be selected, so filling it in would leave the
form looking chosen and submitting empty.

## Low-stock digest — optional, in-process, all-or-nothing

A daily email listing every component at or below reorder level
(`src/modules/notifications/low-stock.notifier.ts`), scheduled by
`node-cron` inside the single API process (`src/shared/jobs/scheduler.ts`) —
no separate worker service. SMTP via `nodemailer`
(`src/shared/mail/mailer.ts`), same optional-integration shape as the Mouser
key: six env vars (`SMTP_HOST/PORT/USER/PASS/FROM`,
`LOW_STOCK_ALERT_EMAILS`) and if any is unset the job never schedules, rather
than the API failing to boot or half-sending.

`isMailConfigured` treats the six as all-or-nothing rather than best-effort —
a host set without credentials is a misconfiguration worth noticing, not a
state to quietly limp through. `LOW_STOCK_ALERT_HOUR` (default 7, UTC)
controls the time; a missed run (the free Render plan can sleep) is
self-healing, since the next day's digest covers the same shortfall, which
is the trade that makes an in-process cron acceptable here where it would not
be for anything time-critical.

## Shared contracts

`packages/contracts` is a standalone workspace package (`@erp/contracts`)
holding every request and response schema. **Both apps depend on it; neither
app imports the other.** `apps/api` and `apps/web` are deployed separately, so
a direct import across them would make the web build require the backend source
tree — it did, and that is why this package exists.

- `@erp/contracts` — the curated barrel the web app uses.
- `@erp/contracts/shared/schemas`, `@erp/contracts/modules/<m>/dtos/index` —
  subpaths the API uses for the internal helpers (`text`, `boolQuery`,
  `uniqueBy`) that the barrel deliberately does not re-export.

It is built to `dist/` by `pnpm --filter @erp/contracts run build`, which runs
automatically on `postinstall` and before web `dev`/`build`/`typecheck`.

The package is **isomorphic: Zod and nothing else.** Anything touching Prisma,
Express or Node builtins would drag the database client into the browser
bundle, so `packages/contracts/eslint.config.mjs` fails the build on such an
import rather than relying on anyone remembering.

To verify the apps are still independent, build the web app with the backend
absent — it must succeed:

```bash
mv apps/api /tmp/hidden && pnpm --filter @erp/web exec next build; mv /tmp/hidden apps/api
```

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

## Select-or-create parties

Intake accepts a manufacturer or supplier as **either** a picked id **or** a
typed name, because someone logging a shipment in front of them must not be
sent to a master-data screen mid-count. The contract is `partyRef` — a union of
`{ id }` and `{ name }` — resolved by `manufacturersService.resolveRef` /
`suppliersService.resolveRef` inside the intake transaction.

A typed name that already exists **resolves to that row** rather than raising a
duplicate error, matched case-insensitively. The user typed a name; they did not
ask to create a second one.

On the web side this is `type="combobox"` on the polymorphic `Input`. Its value
channel is ambiguous by design: an option's value when picked, raw text when
typed. `features/inventory/add-batch/model/partyRef.ts` is the single place
that resolves which, by looking the value up in the options it was given.

## Deployment — API on Render, web on Vercel

`render.yaml` is the API blueprint. The service root is the **repo root**, not
`apps/api`: this is a pnpm workspace and `@erp/contracts` is a workspace
dependency, so installing from inside the package would not resolve it. The
install passes `--prod=false` because `NODE_ENV` is production there and a
production install would drop `typescript` and `prisma`, which the build needs.
`prisma migrate deploy` runs **after** the build, so a compile error fails the
deploy without having already altered the schema.

Render's `healthCheckPath` is `/health/live`, which touches nothing
downstream. `/health` also queries the database and answers 503 when it is
unreachable — watch that one in monitoring, never restart on it, or a database
blip takes out a healthy process.

The two hosts have to agree on three values, and nothing checks them for you:

| Where | Value |
|---|---|
| Render `WEB_ORIGIN` | the web app's Vercel domain, exact, no trailing slash |
| Vercel `API_INTERNAL_URL` | the Render URL, no trailing slash, **no** `/api/v1` |
| Render `COOKIE_SECURE` | `true` — TLS terminates at Render |

`WEB_ORIGIN` is compared exactly by the CSRF `Origin` check, so a trailing
slash or a bare `http://` silently rejects every mutation. `API_INTERNAL_URL`
carries no `/api/v1` because `next.config.ts` appends it.

`DATABASE_URL` is Neon's **pooled** string. `JWT_SECRET` is generated by
Render; changing it invalidates every session already issued, since a stateless
JWT cannot be revoked (D-08).

`apps/api/src/index.ts` exists only to give Vercel's function runtime a default
export. Render runs `server.ts` through `pnpm start`, so that file and the
`exports` field in `apps/api/package.json` are dead once the Vercel API
deployment is retired.

## Not yet built

`tests/unit/catalogue.test.ts` runs the seed's own validation at build time —
every option list non-empty, duplicate-free and declared `select`, every field
accepted by the contract schema. The seed checks the same things, but only
when someone runs it against a real database; these fail in CI instead. The
`inSku` assertion is deliberately an exact list: every rating in a SKU makes it
less readable, so growth there should have to be argued for.

No integration tests — the spec calls for Vitest + Supertest against a real
Postgres, and Playwright for the two core flows. `RUN_HAS_OUTPUT` is
implemented but untested. Opening-balance CSV import is not built. Storybook
stories exist and type-check but do not execute as tests
(`@storybook/addon-vitest` is unwired).
