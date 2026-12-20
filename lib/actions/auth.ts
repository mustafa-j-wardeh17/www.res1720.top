"use server";

import { randomInt } from "node:crypto";
import { after } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  endChallenge,
  getChallenge,
  startChallenge,
  takeGuess,
} from "@/lib/auth/challenge";
import { keyedHash } from "@/lib/auth/crypto";
import { checkPassword, hashPassword } from "@/lib/auth/password";
import { requestOrigin } from "@/lib/auth/request";
import { createSession, endSession } from "@/lib/auth/session";
import { limits, takeAttempt } from "@/lib/auth/throttle";
import { acceptSecondFactor } from "@/lib/auth/two-factor";
import { sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import {
  forgotSchema,
  loginSchema,
  resetSchema,
  type ForgotValues,
  type LoginValues,
  type ResetValues,
} from "@/lib/schemas/admin";
import { silent, type Result } from "./result";

/**
 * Signing in, signing out and resetting a password. On success these move on
 * to the next screen themselves; they only return when something is wrong.
 */

const go = async (href: string) =>
  redirect({ href, locale: await getLocale() });

/** Only ever back into the console, whatever the address bar says. */
const landing = (next: unknown) =>
  typeof next === "string" && /^\/dashboard(?:[/?]|$)/.test(next)
    ? next
    : "/dashboard";

const findByIdentifier = (identifier: string) =>
  prisma.user.findUnique({
    where: identifier.includes("@")
      ? { email: identifier }
      : { username: identifier },
  });

export async function signIn(
  values: LoginValues,
  next?: string,
): Promise<Result> {
  const parsed = loginSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  const { pass, remember } = parsed.data;
  const identifier = parsed.data.user.toLowerCase();

  const { ip } = await requestOrigin();
  const attempt = await takeAttempt(limits.signIn(identifier, ip));
  if (!attempt) return { error: "throttled" };

  const user = await findByIdentifier(identifier);
  if (!(await checkPassword(pass, user?.passwordHash ?? null)) || !user) {
    return { error: "credentials" };
  }
  await attempt.forgive();
  // Said only to someone who knows the password.
  if (!user.active) return { error: "suspended" };

  if (user.totpEnabledAt) {
    await startChallenge({ kind: "signIn", userId: user.id, remember });
    const to = landing(next);
    return go(
      `/auth/verify-otp${to === "/dashboard" ? "" : `?next=${encodeURIComponent(to)}`}`,
    );
  }

  await createSession(user.id, remember);
  return go(landing(next));
}

/** Second step of signing in: the authenticator's code, or a recovery code. */
export async function verifySignIn(
  code: string,
  next?: string,
): Promise<Result> {
  const challenge = await getChallenge();
  if (challenge?.kind !== "signIn" || !challenge.userId) {
    return { error: "codeExpired" };
  }
  const attempt = await takeAttempt(limits.code(challenge.userId));
  if (!attempt) return { error: "throttled" };
  if (!(await takeGuess(challenge.id))) return { error: "codeExpired" };

  const user = await prisma.user.findUnique({
    where: { id: challenge.userId, active: true },
  });
  if (!user || !(await acceptSecondFactor(user, code))) {
    return { error: "codeWrong" };
  }

  await attempt.forgive();
  await endChallenge();
  await createSession(user.id, challenge.remember);
  return go(landing(next));
}

export async function signOut() {
  await endSession();
  return go("/auth/login");
}

/* ── Forgotten password ──────────────────────────────────────────────────── */

/** The same answer whether or not the account exists. */
async function sendResetCode(identifier: string): Promise<Result> {
  const { ip } = await requestOrigin();
  if (!(await takeAttempt(limits.reset(identifier, ip)))) {
    return { error: "throttled" };
  }

  const found = await findByIdentifier(identifier);
  const user = found?.active && found.email ? found : null;
  const code = String(randomInt(1_000_000)).padStart(6, "0");

  await startChallenge({
    kind: "passwordReset",
    userId: user?.id ?? null,
    identifier,
    codeHash: keyedHash(code),
  });

  if (user?.email) {
    const { email, nameEn, nameAr } = user;
    const locale = await getLocale();
    const t = await getTranslations("admin.mail");
    // After the response, so the wait does not give away that a mail was sent.
    after(() =>
      sendMail({
        to: email,
        locale,
        subject: t("resetSubject"),
        lines: [
          t("hello", { name: locale === "ar" ? nameAr : nameEn }),
          t("resetBody"),
          code,
          t("resetNote"),
        ],
      }).catch((error) => console.error("Reset email failed:", error)),
    );
  }
  return {};
}

export async function requestReset(values: ForgotValues): Promise<Result> {
  const parsed = forgotSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };

  const result = await sendResetCode(parsed.data.reset.toLowerCase());
  return result.error ? result : go("/auth/verify-otp");
}

export async function resendReset(): Promise<Result> {
  const challenge = await getChallenge();
  if (challenge?.kind !== "passwordReset" || !challenge.identifier) {
    return { error: "codeExpired" };
  }
  return sendResetCode(challenge.identifier);
}

export async function verifyReset(code: string): Promise<Result> {
  const challenge = await getChallenge();
  if (challenge?.kind !== "passwordReset") return { error: "codeExpired" };
  if (!(await takeGuess(challenge.id))) return { error: "codeExpired" };

  if (!challenge.userId || keyedHash(String(code)) !== challenge.codeHash) {
    return { error: "codeWrong" };
  }
  await prisma.authChallenge.update({
    where: { id: challenge.id },
    data: { verifiedAt: new Date() },
  });
  return go("/auth/reset-password");
}

/**
 * Signs the account out everywhere, and does not sign this browser in: someone
 * with two-factor on still has to pass it.
 */
export async function resetPassword(values: ResetValues): Promise<Result> {
  const parsed = resetSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };

  const challenge = await getChallenge();
  if (!challenge?.verifiedAt || !challenge.userId) {
    return { error: "codeExpired" };
  }
  await prisma.user.update({
    where: { id: challenge.userId },
    data: {
      passwordHash: await hashPassword(parsed.data.next),
      sessions: { deleteMany: {} },
    },
  });
  await endChallenge();
  return go("/auth/login?reset=1");
}
