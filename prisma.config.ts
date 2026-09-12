import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma 7 no longer reads .env on its own. Load it when present (development);
// in Docker the variables come from the environment, which always wins over the file.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Not env("DATABASE_URL"): that throws when unset, and `prisma generate` runs on
    // every install without a database. Commands that connect report a missing URL.
    url: process.env.DATABASE_URL,
  },
});
