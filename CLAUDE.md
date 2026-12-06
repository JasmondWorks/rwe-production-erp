# RWE ERP

Next.js App Router · TypeScript strict · Tailwind v4 · Feature-Sliced Design.

## Layers — never import upward

```
app/ → widgets/ → features/ → entities/ → shared/
```

`shared/` imports nothing from the project. `entities/` imports `shared/` only.
`features/` imports `entities/` + `shared/`. `widgets/` imports `features/` and
below. `app/` imports anything. A feature importing another feature is a
violation — extract the common part down into `entities/` or `shared/` first.

ESLint enforces these boundaries via `no-restricted-imports` in
`eslint.config.mjs`. A boundary error is not a lint nit — relocate the file.

## Hard rules

- Every component is a Server Component by default. `'use client'` goes at the
  exact interactivity boundary — never on a page or layout to satisfy a form.
- One Axios instance only: `src/shared/api/client.ts`.
- Access token in memory via `tokenManager`. Never localStorage/sessionStorage.
- `src/proxy.ts` (Next 16's middleware) reads cookies only — zero API calls.
  Role logic lives in `shared/config/roles.ts`.
- Routes come from `ROUTES` in `shared/config/routes.ts`. Never hardcode.
- Form types are always `z.infer<typeof schema>`, never hand-written.
- `schema.ts` (validation) and `types.ts` (DTOs/responses) stay separate files.
- Query keys come from a `[noun]Keys` factory, never inline strings.
- One Zustand store per entity, wrapped in `devtools`.
- Never `useEffect` for data fetching.
- Every feature and entity exposes a public `index.ts`; import from it only.

Full rules: the `jasmonds-nextjs-fsd` skill.

## Commands

```bash
pnpm dev        # dev server
pnpm build      # production build
pnpm check      # typecheck + lint
```

## Environment

Copy `.env.example` to `.env.local`. `shared/config/env.ts` validates at import
time and throws on a bad value — add new vars to that schema.
