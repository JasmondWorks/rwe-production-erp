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
      "@typescript-eslint/consistent-type-imports": "warn",
      /**
       * The whole point of this package is that it runs in a browser bundle as
       * well as on the server. Anything with a Node or database dependency
       * would be pulled into the web app the moment a schema is imported.
       */
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@prisma/client",
                "node:*",
                "express",
                "argon2",
                "jsonwebtoken",
                "pg",
                "pino*",
              ],
              message:
                "Contracts are isomorphic: Zod and nothing else. A server-only import here ends up in the browser bundle.",
            },
          ],
        },
      ],
    },
  },
);
