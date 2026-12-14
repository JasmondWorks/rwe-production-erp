/**
 * Serverless entrypoint. Vercel resolves this through package.json
 * `exports["."]` and requires the default export to be a request handler or a
 * server — an Express app is both. It never runs server.ts, which owns
 * listen() and signal handling for a long-lived process.
 *
 * The app is built at import time because that is what a serverless platform
 * needs; app.ts itself stays free of module-level side effects so tests and
 * server.ts can each construct their own instance.
 */
import { createApp } from './app.js';

export default createApp();
