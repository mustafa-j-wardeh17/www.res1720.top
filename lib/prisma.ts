import "server-only";
import { createPrisma } from "@/lib/create-prisma";
import { $Enums, Prisma } from "@/lib/generated/prisma/client";

/**
 * The one database client for the whole app. Server code only.
 *
 * `next dev` re-evaluates modules on every edit, so the instance is parked on
 * `globalThis` there — otherwise each save would open another connection pool
 * until MySQL refuses new ones.
 *
 * A parked client keeps the schema it was generated with, though. After a
 * migration and `prisma generate`, it would refuse every query that mentions
 * a new table or column until `next dev` was restarted. So it is parked with
 * the shape of the schema — models, columns, enum values — and replaced when
 * that no longer matches the generated code.
 */
const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof createPrisma>;
  prismaSchema?: string;
};

const schema =
  process.env.NODE_ENV === "production"
    ? ""
    : JSON.stringify([
        $Enums,
        Object.entries(Prisma).filter(
          ([name]) => name === "ModelName" || name.endsWith("ScalarFieldEnum"),
        ),
      ]);

export const prisma =
  (globalForPrisma.prismaSchema === schema && globalForPrisma.prisma) ||
  createPrisma();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaSchema = schema;
}
