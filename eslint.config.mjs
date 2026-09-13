import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { "@next/next/no-img-element": "off" } },
  // Replaces eslint-config-next's default ignores, so those are repeated here.
  globalIgnores([
    "node_modules/**",
    ".next/**",
    ".cache/**",
    "dist/**",
    "out/**",
    "build/**",
    "dist/**",
    "coverage/**",
    "next-env.d.ts",
    "lib/generated/**", // Prisma client, generated on install
    "public/geo/**", // built map data
  ]),
]);

export default eslintConfig;
