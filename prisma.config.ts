import { loadEnvConfig } from "@next/env";
import { defineConfig } from "prisma/config";

// Prisma 7 does not read .env files itself. Going through Next's own loader
// keeps the CLI and the app on the same file and the same precedence.
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    // Not `env()`: that throws when the variable is missing, which would break
    // `prisma generate` on a fresh clone or in CI, where no database is needed.
    url: process.env.DATABASE_URL ?? "",
  },
});
