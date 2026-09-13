import { build } from "esbuild";
await build({
  entryPoints: [
    "worker/index.ts",
    "scripts/seed-races.ts",
    "scripts/import-nominees.ts",
    "scripts/import-groups.ts",
    "scripts/import-markets.ts",
    "scripts/results-coverage.ts",
  ],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  packages: "external",
  outdir: "dist",
  outbase: ".",
  banner: {
    js: "import {createRequire} from 'node:module';const require=createRequire(import.meta.url);",
  },
});
