import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { ChallengeKind } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { CHALLENGE_COOKIE, COOKIE_OPTIONS } from "./cookies";
import { randomToken, sha256 } from "./crypto";

/**
 * Carries someone from one auth screen to the next. The cookie proves it is the
 * same browser; everything about the account stays on the server.
 */
const LIFETIME = 10 * 60_000;
const MAX_GUESSES = 5;

export async function startChallenge(data: {
  kind: ChallengeKind;
  userId: number | null;
  identifier?: string;
  codeHash?: string;
  remember?: boolean;
}) {
  await endChallenge();
  const token = randomToken();
  const now = new Date();
  await prisma.authChallenge.create({
    data: {
      ...data,
      tokenHash: sha256(token),
      createdAt: now,
      expiresAt: new Date(now.getTime() + LIFETIME),
    },
  });
  (await cookies()).set(CHALLENGE_COOKIE, token, {
    ...COOKIE_OPTIONS,
    maxAge: LIFETIME / 1000,
  });
}

export const getChallenge = cache(async () => {
  const token = (await cookies()).get(CHALLENGE_COOKIE)?.value;
  if (!token) return null;
  const challenge = await prisma.authChallenge.findUnique({
    where: { tokenHash: sha256(token) },
  });
  return challenge && challenge.expiresAt > new Date() ? challenge : null;
});

/** Uses up one guess. False once there are none left. */
export async function takeGuess(id: number): Promise<boolean> {
  const { count } = await prisma.authChallenge.updateMany({
    where: { id, attempts: { lt: MAX_GUESSES } },
    data: { attempts: { increment: 1 } },
  });
  return count === 1;
}

export async function endChallenge() {
  const jar = await cookies();
  const token = jar.get(CHALLENGE_COOKIE)?.value;
  if (!token) return;
  await prisma.authChallenge.deleteMany({
    where: { tokenHash: sha256(token) },
  });
  jar.delete({ name: CHALLENGE_COOKIE, ...COOKIE_OPTIONS });
}
