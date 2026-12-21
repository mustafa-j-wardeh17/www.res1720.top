import "server-only";
import { prisma } from "@/lib/prisma";
import type { FunnelStep } from "@/lib/generated/prisma/enums";
import { addDays, shopDay, shopTime } from "@/lib/orders/schedule";
import { FUNNEL_STEPS } from "@/lib/funnel-steps";

/**
 * The way to an order, counted: how many visits opened the site, looked at a
 * dish, put something in the bag, reached the checkout, and ordered. Counts
 * per day only (`funnel_days`); the browser says each step once per session
 * (lib/funnel-client.ts), and the orders come from the orders themselves.
 */

/** One more visit reached `step` today. */
export async function countStep(step: FunnelStep, now = Date.now()) {
  const day = shopDay(now);
  await prisma.$executeRaw`
    INSERT INTO funnel_days (day, step, count) VALUES (${day}, ${step}, 1)
    ON DUPLICATE KEY UPDATE count = count + 1`;
}

export interface FunnelView {
  days: number;
  steps: { step: FunnelStep | "order"; count: number }[];
}

/** The last `days` days, today included, step by step. */
export async function getFunnel(days = 7, now = Date.now()): Promise<FunnelView> {
  const today = shopDay(now);
  const from = addDays(today, -(days - 1));
  const [rows, orders] = await Promise.all([
    prisma.funnelDay.groupBy({
      by: ["step"],
      where: { day: { gte: new Date(`${from}T00:00:00Z`) } },
      _sum: { count: true },
    }),
    prisma.order.count({
      where: {
        status: { notIn: ["awaitingPayment", "cancelled"] },
        createdAt: { gte: new Date(shopTime(from, "00:00")) },
      },
    }),
  ]);
  const sum = new Map(rows.map((r) => [r.step, r._sum.count ?? 0]));
  return {
    days,
    steps: [
      ...FUNNEL_STEPS.map((step) => ({ step, count: sum.get(step) ?? 0 })),
      { step: "order" as const, count: orders },
    ],
  };
}
