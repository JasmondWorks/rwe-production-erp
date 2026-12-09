/**
 * Entry point when the API is deployed as its own application on Vercel.
 *
 * A plain serverless function with framework detection turned off in
 * vercel.json: the Express preset insists its entrypoint import `express`
 * itself, which would mean duplicating app assembly that `createApp()` already
 * owns. vercel.json rewrites every path here, so Express keeps its routing and
 * the `/api/v1` prefix the contracts document.
 *
 * Plain JavaScript over `dist/`, deliberately. The platform runs a TypeScript
 * pass of its own, with compiler options that are not this project's — it
 * resolves helmet's types to a namespace and rejects a default import that
 * `pnpm build` accepts. The real `tsc` build runs in this repo instead, and
 * only its output is deployed, so nothing is compiled twice under two sets of
 * rules. See .vercelignore.
 *
 * `createApp()` builds the Express app without binding a port — a split that
 * exists so supertest can drive it, and exactly what a serverless function
 * needs. `src/server.ts` remains the entry for running as a long-lived process,
 * and still owns `listen()`.
 */
import { createApp } from '../dist/app.js';

export default createApp();
