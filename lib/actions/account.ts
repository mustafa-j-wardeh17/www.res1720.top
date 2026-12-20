"use server";

import { refresh } from "next/cache";
import { encode } from "uqr";
import { decrypt, encrypt } from "@/lib/auth/crypto";
import { identityTaken } from "@/lib/auth/identity";
import { checkPassword, hashPassword } from "@/lib/auth/password";
import { adminAllowed, requireUser } from "@/lib/auth/session";
import { limits, takeAttempt } from "@/lib/auth/throttle";
import { matchTotp, newTotpSecret, totpUri } from "@/lib/auth/totp";
import { issueRecoveryCodes } from "@/lib/auth/two-factor";
import { prisma } from "@/lib/prisma";
import {
  accountSchema,
  confirmSchema,
  passwordSchema,
  type AccountValues,
  type ConfirmValues,
  type PasswordValues,
} from "@/lib/schemas/admin";
import { silent, type Failure, type Result } from "./result";

/**
 * Settings: what people change about their own account. Every action works on
 * whoever is signed in — none of them takes a user id.
 */

/**
 * Asks for the password again before anything that could be used to take the
 * account over from an unlocked screen.
 */
async function confirmPassword(
  userId: number,
  password: string,
): Promise<Failure | null> {
  const attempt = await takeAttempt(limits.confirm(userId));
  if (!attempt) return { error: "throttled" };
  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!(await checkPassword(password, passwordHash))) {
    return { error: "passwordWrong", field: "current" };
  }
  await attempt.forgive();
  return null;
}

export async function updateAccount(values: AccountValues): Promise<Result> {
  const { id } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = accountSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  const { current, ...next } = parsed.data;

  const before = await prisma.user.findUniqueOrThrow({ where: { id } });
  // Both are ways in: the username to sign in with, the email to reset with.
  if (
    next.username !== before.username ||
    next.email !== (before.email ?? "")
  ) {
    const refused =
      (await confirmPassword(id, current)) ?? (await identityTaken(next, id));
    if (refused) return refused;
  }
  await prisma.user.update({
    where: { id },
    data: { ...next, email: next.email || null },
  });
  refresh();
  return {};
}

/** Also signs out every other device. */
export async function changePassword(values: PasswordValues): Promise<Result> {
  const { id, sessionId } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = passwordSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };

  const refused = await confirmPassword(id, parsed.data.current);
  if (refused) return refused;

  await prisma.user.update({
    where: { id },
    data: {
      passwordHash: await hashPassword(parsed.data.next),
      sessions: { deleteMany: { id: { not: sessionId } } },
    },
  });
  refresh();
  return {};
}

/* ── Two-factor ──────────────────────────────────────────────────────────── */

export interface TwoFactorSetup {
  /** For typing in by hand when the camera is no use. */
  secret: string;
  /** The QR code as one SVG path in a `size` × `size` box. */
  qr: { size: number; path: string };
}

/** Makes a new secret. Nothing is switched on until `finishTwoFactor`. */
export async function startTwoFactor(
  values: ConfirmValues,
): Promise<Result<TwoFactorSetup>> {
  const { id, username } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = confirmSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  const refused = await confirmPassword(id, parsed.data.current);
  if (refused) return refused;

  const secret = newTotpSecret();
  const { count } = await prisma.user.updateMany({
    // Never replace a secret that is in use.
    where: { id, totpEnabledAt: null },
    data: { totpSecret: encrypt(secret), totpLastStep: null },
  });
  if (!count) return { error: "invalid" };

  const { size, data } = encode(totpUri(secret, username), { border: 2 });
  const path = data
    .flatMap((row, y) =>
      row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")),
    )
    .join("");
  return { secret, qr: { size, path } };
}

/** A right code proves the app has the secret; only then is it switched on. */
export async function finishTwoFactor(
  code: string,
): Promise<Result<{ recoveryCodes: string[] }>> {
  const { id, sessionId } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  const attempt = await takeAttempt(limits.code(id));
  if (!attempt) return { error: "throttled" };

  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  if (!user.totpSecret || user.totpEnabledAt) return { error: "invalid" };
  const step = matchTotp(decrypt(user.totpSecret), String(code), null);
  if (step === null) return { error: "codeWrong" };
  await attempt.forgive();

  const recoveryCodes = await issueRecoveryCodes(id);
  await prisma.user.update({
    where: { id },
    data: {
      totpEnabledAt: new Date(),
      totpLastStep: step,
      // Devices that signed in with the password alone have to do it again.
      sessions: { deleteMany: { id: { not: sessionId } } },
    },
  });
  // No refresh here: the codes stay on screen until the person has saved them.
  return { recoveryCodes };
}

export async function stopTwoFactor(values: ConfirmValues): Promise<Result> {
  const { id } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = confirmSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  const refused = await confirmPassword(id, parsed.data.current);
  if (refused) return refused;

  await prisma.user.update({
    where: { id },
    data: {
      totpSecret: null,
      totpEnabledAt: null,
      totpLastStep: null,
      recoveryCodes: { deleteMany: {} },
    },
  });
  refresh();
  return {};
}

/** A fresh set. The old codes stop working. */
export async function renewRecoveryCodes(
  values: ConfirmValues,
): Promise<Result<{ recoveryCodes: string[] }>> {
  const { id } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = confirmSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  const refused = await confirmPassword(id, parsed.data.current);
  if (refused) return refused;

  const enabled = await prisma.user.count({
    where: { id, totpEnabledAt: { not: null } },
  });
  if (!enabled) return { error: "invalid" };
  return { recoveryCodes: await issueRecoveryCodes(id) };
}

/* ── Devices ─────────────────────────────────────────────────────────────── */

export async function endDevice(sessionId: number): Promise<Result> {
  const { id } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  await prisma.session.deleteMany({
    where: { id: Number(sessionId), userId: id },
  });
  refresh();
  return {};
}

export async function endOtherDevices(): Promise<Result> {
  const { id, sessionId } = await requireUser();
  if (!(await adminAllowed())) return { error: "throttled" };
  await prisma.session.deleteMany({
    where: { userId: id, id: { not: sessionId } },
  });
  refresh();
  return {};
}
