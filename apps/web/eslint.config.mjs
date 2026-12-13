import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { createRequire } from "module";

var require = createRequire(import.meta.url);
var module = { exports: {} };

/**
 * Feature-Sliced Design layer boundaries.
 * app → widgets → features → entities → shared. Never import upward.
 */
const upwardImports = (forbidden) => ({
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: forbidden.map(({ group, message }) => ({ group, message })),
      },
    ],
  },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  {
    rules: {
      // `const { sku: _sku, ...patch } = values` is how a field is omitted
      // before a PATCH. ignoreRestSiblings is the option for exactly that.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrors: "none",
          ignoreRestSiblings: true,
        },
      ],
    },
  },

  {
    files: ["shared/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: [
          "@/app/*",
          "@/views/*",
          "@/widgets/*",
          "@/features/*",
          "@/entities/*",
        ],
        message:
          "shared/ may not import from any other layer. Keep it dependency-free.",
      },
    ]),
  },

  {
    files: ["entities/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: ["@/app/*", "@/views/*", "@/widgets/*", "@/features/*"],
        message: "entities/ may only import from shared/.",
      },
    ]),
  },

  {
    files: ["features/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: ["@/app/*", "@/views/*", "@/widgets/*"],
        message: "features/ may only import from entities/ and shared/.",
      },
    ]),
  },

  {
    files: ["widgets/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: ["@/app/*", "@/views/*"],
        message: "widgets/ may only import features/, entities/ and shared/.",
      },
    ]),
  },

  {
    files: ["views/**/*.{ts,tsx}"],
    ...upwardImports([
      { group: ["@/app/*"], message: "views/ may not import from app/." },
    ]),
  },

  {
    files: ["**/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            {
              group: ["@/shared/api/client", "axios"],
              message:
                "ui/ never calls apiClient — move the call to an api/ directory.",
            },
          ],
        },
      ],
    },
  },

  {
    files: ["shared/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "zustand",
                "zustand/*",
                "@/shared/api/*",
                "@/entities/*",
                "@/features/*",
              ],
              message:
                "shared/ui/ is props-only — no store reads, no API calls.",
            },
          ],
        },
      ],
    },
  },

  {
    // Modal is the single entry point; dialog.tsx is internal to it.
    files: [
      "features/**/*.{ts,tsx}",
      "widgets/**/*.{ts,tsx}",
      "views/**/*.{ts,tsx}",
      "entities/**/*.{ts,tsx}",
      "app/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/shared/ui/dialog", "@/shared/ui/alert-dialog"],
              message:
                "Import Modal from @/shared/ui/modal. dialog.tsx is internal to it.",
            },
          ],
        },
      ],
    },
  },

  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".remember/**",
    "src/app/**/page.tsx.bak",
  ]),
]);

export default eslintConfig;
