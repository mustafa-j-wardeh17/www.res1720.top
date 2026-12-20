import "server-only";
import { prisma } from "@/lib/prisma";
import { sha256 } from "./crypto";

const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

interface Limit {
  key: string;
  max: number;
  windowMs: number;
}

/**
 * The limits. Each one is "at most `max` tries for this key per window".
 *
 * Sign-in has three because one is not enough: per person *and* address stops
 * ordinary guessing without letting a stranger lock the owner out from
 * elsewhere, per person alone caps a guess spread over many addresses, and per
 * address alone caps one address trying many people.
 */
export const limits = {
  signIn: (identifier: string, ip: string): Limit[] => [
    { key: `sign-in|${identifier}|${ip}`, max: 5, windowMs: 15 * MINUTE },
    { key: `sign-in|${identifier}`, max: 50, windowMs: 15 * MINUTE },
    { key: `sign-in-ip|${ip}`, max: 30, windowMs: 15 * MINUTE },
  ],
  /** Authenticator and recovery codes. */
  code: (userId: number): Limit[] => [
    { key: `code|${userId}`, max: 10, windowMs: 15 * MINUTE },
  ],
  /** "Type your password again" inside settings. */
  confirm: (userId: number): Limit[] => [
    { key: `confirm|${userId}`, max: 5, windowMs: 15 * MINUTE },
  ],
  /** Each reset email buys five guesses at six digits, so these are scarce. */
  reset: (identifier: string, ip: string): Limit[] => [
    { key: `reset|${identifier}`, max: 5, windowMs: DAY },
    { key: `reset-ip|${ip}`, max: 20, windowMs: DAY },
  ],
  /**
   * Placing an order. Generous for a family ordering twice, tight for a script.
   * Sending the same order again (a double tap, a dropped connection) is not
   * counted: it finds the first one before it gets here.
   */
  order: (phone: string, ip: string): Limit[] => [
    { key: `order|${phone}`, max: 6, windowMs: 15 * MINUTE },
    { key: `order-ip|${ip}`, max: 12, windowMs: 15 * MINUTE },
  ],
  /** Each card payment opens a page at the card company. */
  payment: (orderId: number, ip: string): Limit[] => [
    { key: `pay|${orderId}`, max: 8, windowMs: 60 * MINUTE },
    { key: `pay-ip|${ip}`, max: 20, windowMs: 15 * MINUTE },
  ],
  /** Checkout asks whether a number has a discount of its own. */
  perk: (ip: string): Limit[] => [
    { key: `perk-ip|${ip}`, max: 40, windowMs: 15 * MINUTE },
  ],
};

/**
 * Takes one try from every limit, or returns null if any is used up.
 *
 * The try is recorded *before* it is counted, so a burst of parallel requests
 * cannot all slip in under the limit. Refused tries are not kept: hammering a
 * locked door does not keep it locked.
 *
 * Call `forgive()` once the person has proved who they are.
 */
export async function takeAttempt(list: Limit[]) {
  // Hashed: people do type their password into the username box.
  const keys = list.map(({ key }) => sha256(key));
  const now = Date.now();

  const rows = await Promise.all(
    keys.map((key) =>
      prisma.authAttempt.create({
        data: { key, createdAt: new Date(now) },
        select: { id: true },
      }),
    ),
  );
  const refund = () =>
    prisma.authAttempt.deleteMany({
      where: { id: { in: rows.map((row) => row.id) } },
    });

  const counts = await Promise.all(
    list.map(({ windowMs }, i) =>
      prisma.authAttempt.count({
        where: { key: keys[i], createdAt: { gt: new Date(now - windowMs) } },
      }),
    ),
  );
  if (counts.some((count, i) => count > list[i].max)) {
    await refund();
    return null;
  }

  return {
    /** Gives this try back and clears the first, most personal, limit. */
    forgive: async () => {
      await refund();
      await prisma.authAttempt.deleteMany({ where: { key: keys[0] } });
    },
  };
}
