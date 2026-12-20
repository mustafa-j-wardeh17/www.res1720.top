import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/lib/generated/prisma/client";

/**
 * Builds a database client from DATABASE_URL.
 *
 * The app never calls this directly — it shares the instance in `lib/prisma.ts`.
 * It is separate so command-line scripts such as the seed can connect the same
 * way without tripping over `server-only`.
 */
export function createPrisma() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error("DATABASE_URL is not set — copy .env.example to .env.");
  }

  // XAMPP runs MySQL in non-strict mode, where a name that is too long is cut
  // short and an invalid status is blanked, both without an error. Strict mode
  // is switched on per connection so the server's other databases keep theirs.
  const url = new URL(raw);
  url.searchParams.set(
    "sessionVariables",
    JSON.stringify({ sql_mode: "TRADITIONAL" }),
  );

  return new PrismaClient({ adapter: new PrismaMariaDb(url.toString()) });
}
