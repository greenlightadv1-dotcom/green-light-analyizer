import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated landing engine, served as a static script (see
    // src/components/landing/redesign/LandingRedesign.tsx).
    "public/landing/**",
  ]),
  {
    rules: {
      // `useActionState` requires a fixed (prevState, formData) signature —
      // an underscore prefix is this codebase's existing convention for the
      // ones a given action doesn't need.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
    },
  },
]);

export default eslintConfig;
