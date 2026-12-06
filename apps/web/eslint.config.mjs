import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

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
    files: ["src/shared/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: ["@/app/*", "@/widgets/*", "@/features/*", "@/entities/*"],
        message:
          "shared/ may not import from any other layer. Keep it dependency-free.",
      },
    ]),
  },

  {
    files: ["src/entities/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: ["@/app/*", "@/widgets/*", "@/features/*"],
        message: "entities/ may only import from shared/.",
      },
    ]),
  },

  {
    files: ["src/features/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: ["@/app/*", "@/widgets/*"],
        message: "features/ may only import from entities/ and shared/.",
      },
    ]),
  },

  {
    files: ["src/widgets/**/*.{ts,tsx}"],
    ...upwardImports([
      {
        group: ["@/app/*"],
        message: "widgets/ may not import from app/.",
      },
    ]),
  },

  {
    files: ["src/**/ui/**/*.{ts,tsx}"],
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
    files: ["src/shared/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["zustand", "zustand/*", "@/shared/api/*", "@/entities/*", "@/features/*"],
              message:
                "shared/ui/ is props-only — no store reads, no API calls.",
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
