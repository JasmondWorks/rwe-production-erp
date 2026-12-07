import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // @ maps to the repo root — there is no src/.
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./shared/lib/test-setup.ts"],
    include: ["**/*.test.{ts,tsx}"],
    // Stories are type-checked by tsc and will be run as browser tests once
    // @storybook/addon-vitest is wired (jasmond-testing); they are not jsdom
    // unit tests.
    exclude: ["node_modules/**", ".next/**", "**/*.stories.tsx"],
  },
});
