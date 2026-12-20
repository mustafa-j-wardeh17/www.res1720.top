import "server-only";
import type { Failure } from "@/lib/actions/result";
import { prisma } from "@/lib/prisma";

/** Is the username or email already someone else's? `ownId` is not "else". */
export async function identityTaken(
  { username, email }: { username: string; email: string },
  ownId?: number,
): Promise<Failure | null> {
  const clash = await prisma.user.findFirst({
    where: {
      id: { not: ownId },
      OR: [{ username }, ...(email ? [{ email }] : [])],
    },
    select: { username: true },
  });
  if (!clash) return null;
  return clash.username === username
    ? { error: "usernameTaken", field: "username" }
    : { error: "emailTaken", field: "email" };
}
