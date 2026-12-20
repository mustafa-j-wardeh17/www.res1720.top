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
    // The Claude-design export this UI was ported from. Reference material,
    // not project source — it ships its own bundled runtime.
    "claude-generated-website-design/**",
    // Prisma client, generated.
    "lib/generated/**",
  ]),
]);

export default eslintConfig;
