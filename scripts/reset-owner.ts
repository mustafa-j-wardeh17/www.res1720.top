import { loadEnvConfig } from "@next/env";
import { hashPassword } from "../lib/auth/password";
import { createPrisma } from "../lib/create-prisma";

/**
 * The way back in when the owner has lost their password or their phone.
 *
 *     npm run owner:reset
 *
 * Sets the owner's password to ADMIN_PASSWORD, turns two-factor off and signs
 * every device out. Needs access to the server, which is the point.
 */

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

async function main() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("Set ADMIN_PASSWORD in .env to at least 8 characters.");
  }

  const prisma = createPrisma();
  try {
    const owner = await prisma.user.findFirst({ where: { role: "owner" } });
    if (!owner) throw new Error("No owner yet — run `npm run db:seed`.");
    await prisma.user.update({
      where: { id: owner.id },
      data: {
        passwordHash: await hashPassword(password),
        totpSecret: null,
        totpEnabledAt: null,
        totpLastStep: null,
        recoveryCodes: { deleteMany: {} },
        sessions: { deleteMany: {} },
      },
    });
    console.log(
      `Owner "${owner.username}": password set to ADMIN_PASSWORD, two-factor off.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
