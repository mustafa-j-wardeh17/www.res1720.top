import "server-only";
import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { decrypt, keyedHash } from "./crypto";
import { matchTotp } from "./totp";

const RECOVERY_CODES = 8;
/** No 0/o or 1/l/i: these get copied by hand from paper. */
const RECOVERY_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";

/** `k7mqp-3xw9d`. Case and dashes do not matter when it is typed back. */
const plainCode = (code: string) =>
  code.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Replaces the person's recovery codes. This is the only time they are seen. */
export async function issueRecoveryCodes(userId: number): Promise<string[]> {
  const codes = Array.from({ length: RECOVERY_CODES }, () => newRecoveryCode());
  await prisma.$transaction([
    prisma.recoveryCode.deleteMany({ where: { userId } }),
    prisma.recoveryCode.createMany({
      data: codes.map((code) => ({
        userId,
        codeHash: keyedHash(plainCode(code)),
      })),
    }),
  ]);
  return codes;
}

function newRecoveryCode(): string {
  const text = Array.from(
    { length: 10 },
    () => RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)],
  ).join("");
  return `${text.slice(0, 5)}-${text.slice(5)}`;
}

/**
 * Checks a six-digit code from the app, or a recovery code, and uses it up.
 * Both are claimed with a conditional write, so the same code sent twice at
 * once is accepted once.
 */
export async function acceptSecondFactor(
  user: { id: number; totpSecret: string | null; totpLastStep: number | null },
  input: string,
): Promise<boolean> {
  const code = plainCode(String(input));

  if (/^\d{6}$/.test(code)) {
    if (!user.totpSecret) return false;
    const step = matchTotp(decrypt(user.totpSecret), code, user.totpLastStep);
    if (step === null) return false;
    const { count } = await prisma.user.updateMany({
      where: {
        id: user.id,
        OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }],
      },
      data: { totpLastStep: step },
    });
    return count === 1;
  }

  const { count } = await prisma.recoveryCode.deleteMany({
    where: { userId: user.id, codeHash: keyedHash(code) },
  });
  return count === 1;
}
