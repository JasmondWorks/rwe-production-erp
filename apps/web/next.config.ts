import type { NextConfig } from "next";

const apiInternalUrl = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  /**
   * Deliberately off. Every route behind the auth gate reads the erp_session
   * cookie, so none of them can be prerendered — and with cacheComponents on,
   * Next answers a redirect() from a Server Component with a 200 shell plus a
   * client-side redirect instead of a server 307. For an authorization gate the
   * server-side redirect is the one we want.
   */
  cacheComponents: false,
  partialPrefetching: false,

  /**
   * The nav collapsed to six links and these paths moved. Redirecting rather
   * than deleting keeps existing bookmarks and printed labels working.
   */
  async redirects() {
    return [
      { source: "/stock", destination: "/inventory", permanent: false },
      { source: "/stock/new", destination: "/inventory/new", permanent: false },
      { source: "/components", destination: "/inventory?tab=components", permanent: false },
      { source: "/categories", destination: "/inventory?tab=categories", permanent: false },
      { source: "/suppliers", destination: "/sources", permanent: false },
      { source: "/manufacturers", destination: "/sources?tab=manufacturers", permanent: false },
      { source: "/setup", destination: "/sources", permanent: false },
    ];
  },

  /**
   * Same-origin proxy (D-04). The browser only ever talks to the web origin, so
   * erp_session is a first-party cookie, SameSite=Lax holds, and production
   * needs no CORS setup — it works on a bare IP.
   */
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: `${apiInternalUrl}/api/v1/:path*` },
    ];
  },

  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
