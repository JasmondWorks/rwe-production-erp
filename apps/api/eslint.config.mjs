import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { createRequire } from "module";

var require = createRequire(import.meta.url);
var module = { exports: {} };

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      // Express identifies the error handler by arity, so its 4th param must
      // stay declared even when unused.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrors: "none",
        },
      ],
      "@typescript-eslint/consistent-type-imports": "warn",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/*.repository", "**/*.repository.js"],
              importNames: ["*"],
              message:
                "A module never imports another module's repository. Go service to service.",
            },
          ],
        },
      ],
    },
  },
  {
    // Controllers and routes may not reach the database directly.
    files: ["src/modules/**/*.controller.ts", "src/modules/**/*.routes.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/prisma", "@prisma/client", "**/*.repository"],
              message:
                "Controllers and routes hold no data access. Call a service.",
            },
          ],
        },
      ],
    },
  },
  {
    // Services are framework-agnostic: no Express types.
    files: ["src/modules/**/*.service.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "express", message: "Services never touch req or res." },
          ],
        },
      ],
    },
  },
);
