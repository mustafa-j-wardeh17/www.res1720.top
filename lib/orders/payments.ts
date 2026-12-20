import "server-only";
import { randomBytes } from "node:crypto";
import { orderLinkToken } from "@/lib/auth/crypto";
import { prisma } from "@/lib/prisma";
import { toAgorot } from "@/lib/money";
import type { Prisma } from "@/lib/generated/prisma/client";
import {
  LahzaError,
  startPayment,
  verifyPayment,
  type Verification,
} from "@/lib/payments/lahza";
import { paymentKeys, readOrderSettings } from "@/lib/orders/rules";

/**
 * Card payments, from opening Lahza's page to the order reaching the kitchen.
 *
 * Nothing the browser says about a payment is believed. Lahza's return visit,
 * its webhook and the background check all end in the same place: ask Lahza
 * (`verifyPayment`), then `settle`. That makes the order of events irrelevant
 * and repeating any of them harmless — a webhook sent twice, a customer who
 * refreshes the return page, two servers checking at once, or a power cut
 * between "paid" and "saved" (the next check finds the payment again).
 *
 * The rules that keep money and orders in step:
 *   - A payment attempt is claimed with a conditional update before anything
 *     else is changed, so exactly one caller acts on a success.
 *   - The order row is locked while it changes.
 *   - The amount and currency Lahza reports must be the ones asked for.
 *   - A payment for an order closed as unpaid reopens it, flagged; a second
 *     payment for a paid order is flagged for a refund. Money taken is never
 *     silently ignored.
 */

const MINUTE = 60_000;

/** An unfinished card order is closed after this long. */
export const PAYMENT_WINDOW = 60 * MINUTE;
/** An open payment page is offered again, rather than a new one, this long. */
const REUSE_PAGE_FOR = 20 * MINUTE;
/** Two "pay" presses this close together are one press. */
const SAME_PRESS = 10_000;

/** Unique at Lahza too: letters, digits and dashes. */
const newReference = (orderId: number) =>
  `SF-${orderId}-${randomBytes(6).toString("hex")}`;

/** `/ar/order/…`: the customer's own page for one order. */
export function orderPath(order: { locale: string; idempotencyKey: string }) {
  const locale = order.locale === "en" ? "en" : "ar";
  return `/${locale}/order/${orderLinkToken(order.idempotencyKey)}`;
}

type Tx = Prisma.TransactionClient;

/** Holds the order row until the transaction ends. */
async function lockOrder(tx: Tx, orderId: number) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
}

/**
 * The customer behind a confirmed order, made on their first one. One
 * statement, so two first orders from one phone at once still make one
 * customer.
 */
export async function confirmCustomer(
  tx: Tx,
  order: { customerPhone: string; customerName: string },
): Promise<number> {
  await tx.$executeRaw`
    INSERT INTO customers (phone, name, last_order_at, created_at, updated_at)
    VALUES (${order.customerPhone}, ${order.customerName}, NOW(3), NOW(3), NOW(3))
    ON DUPLICATE KEY UPDATE
      name = VALUES(name),
      last_order_at = VALUES(last_order_at),
      updated_at = VALUES(updated_at)`;
  const { id } = await tx.customer.findUniqueOrThrow({
    where: { phone: order.customerPhone },
    select: { id: true },
  });
  return id;
}

interface AttemptRef {
  id: number;
  orderId: number;
  amount: number;
  currency: string;
  createdAt: Date;
}

/** What Lahza said about one attempt, applied to it and to its order. */
export async function settle(attempt: AttemptRef, result: Verification) {
  const now = new Date();
  const checked = { checkedAt: now, checks: { increment: 1 } };

  if (result.state === "success") {
    const exact =
      result.amount === attempt.amount && result.currency === attempt.currency;
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.paymentAttempt.updateMany({
        where: {
          id: attempt.id,
          status: { in: ["pending", "failed", "abandoned"] },
        },
        data: {
          ...checked,
          status: exact ? "success" : "mismatch",
          providerId: result.providerId,
          gatewayResponse: result.gatewayResponse,
          channel: result.channel,
          cardBrand: result.cardBrand,
          cardLast4: result.cardLast4,
          paidAt: result.paidAt ?? now,
        },
      });
      if (claimed.count === 0) return; // Somebody else got here first.

      await lockOrder(tx, attempt.orderId);
      const order = await tx.order.findUniqueOrThrow({
        where: { id: attempt.orderId },
        select: {
          status: true,
          paymentStatus: true,
          confirmedAt: true,
          customerPhone: true,
          customerName: true,
        },
      });
      const event = (kind: Prisma.OrderEventCreateManyInput["kind"], note?: string) =>
        tx.orderEvent.create({
          data: { orderId: attempt.orderId, kind, note: note?.slice(0, 300) },
        });

      if (!exact) {
        // Kept as data, so the dashboard can say it in shekels and in its own language.
        await event(
          "paymentMismatch",
          JSON.stringify({
            paid: result.amount,
            paidCurrency: result.currency,
            asked: attempt.amount,
            currency: attempt.currency,
          }),
        );
        return;
      }
      if (order.paymentStatus === "paid") {
        await event("duplicatePayment", result.providerId ?? undefined);
        return;
      }

      const reopened = order.status === "cancelled";
      const customerId = await confirmCustomer(tx, order);
      await tx.order.update({
        where: { id: attempt.orderId },
        data: {
          // Also when the customer had switched to cash: the card paid, so
          // nobody should collect cash at the door.
          paymentMethod: "card",
          paymentStatus: "paid",
          paidAt: result.paidAt ?? now,
          status:
            order.status === "awaitingPayment" || reopened
              ? "new"
              : order.status,
          confirmedAt: order.confirmedAt ?? now,
          customerId,
          ...(reopened && { cancelledAt: null, cancelReason: null }),
        },
      });
      await event(
        reopened ? "paidAfterCancel" : "paymentSucceeded",
        [result.cardBrand, result.cardLast4 && `•••• ${result.cardLast4}`]
          .filter(Boolean)
          .join(" ") || undefined,
      );
      if (order.status === "awaitingPayment" || reopened) {
        await tx.orderEvent.create({
          data: {
            orderId: attempt.orderId,
            kind: "statusChanged",
            fromStatus: order.status,
            toStatus: "new",
          },
        });
      }
    });
    return;
  }

  if (result.state === "failed") {
    await prisma.$transaction(async (tx) => {
      const changed = await tx.paymentAttempt.updateMany({
        where: { id: attempt.id, status: "pending" },
        data: { ...checked, status: "failed", providerId: result.providerId, gatewayResponse: result.gatewayResponse },
      });
      if (changed.count > 0) {
        await tx.orderEvent.create({
          data: {
            orderId: attempt.orderId,
            kind: "paymentFailed",
            note: result.gatewayResponse?.slice(0, 300),
          },
        });
      } else {
        await tx.paymentAttempt.updateMany({
          where: { id: attempt.id },
          data: checked,
        });
      }
    });
    return;
  }

  // Not decided, or never started: give up on it once it is old enough.
  const stale = now.getTime() - attempt.createdAt.getTime() > PAYMENT_WINDOW;
  await prisma.paymentAttempt.updateMany({
    where: { id: attempt.id, status: "pending" },
    data: {
      ...checked,
      ...(result.state === "pending" && {
        providerId: result.providerId,
        gatewayResponse: result.gatewayResponse,
      }),
      ...(stale && { status: "abandoned" }),
    },
  });
}

const attemptFields = {
  id: true,
  orderId: true,
  amount: true,
  currency: true,
  createdAt: true,
  reference: true,
} as const;

/**
 * Asks Lahza about the attempts of one order that could still turn into a
 * payment. False when Lahza could not be asked.
 */
export async function refreshOrderPayments(
  orderId: number,
  { notCheckedFor = 0 } = {},
): Promise<boolean> {
  const settings = await readOrderSettings();
  const { secret } = paymentKeys(settings);
  if (!secret) return false;
  const now = Date.now();
  const attempts = await prisma.paymentAttempt.findMany({
    where: {
      orderId,
      checkoutUrl: { not: null },
      OR: [
        { status: "pending" },
        // A declined card can still be followed by a good one on the same page.
        { status: { in: ["failed", "abandoned"] }, createdAt: { gt: new Date(now - 24 * 60 * MINUTE) } },
      ],
      ...(notCheckedFor > 0 && {
        AND: [
          {
            OR: [
              { checkedAt: null },
              { checkedAt: { lt: new Date(now - notCheckedFor) } },
            ],
          },
        ],
      }),
    },
    select: attemptFields,
    orderBy: { id: "asc" },
    take: 10,
  });
  let reached = true;
  for (const attempt of attempts) {
    try {
      await settle(attempt, await verifyPayment(secret, attempt.reference));
    } catch (error) {
      if (!(error instanceof LahzaError)) throw error;
      console.error(error.message);
      reached = false;
    }
  }
  return reached;
}

export type PayStart =
  | { kind: "redirect"; url: string }
  /** It was paid after all. */
  | { kind: "paid" }
  /** Not waiting for a card payment any more. */
  | { kind: "closed" }
  | { kind: "unavailable"; reason: "noKey" | "lahza" | "busy" };

/**
 * Sends the customer to Lahza to pay for an order: the page already open for
 * it when `reuse` allows, otherwise a new one. Before a new one, the old ones
 * are checked, so nobody is asked to pay twice.
 */
export async function beginCardPayment(
  orderId: number,
  baseUrl: string,
  { reuse }: { reuse: boolean },
): Promise<PayStart> {
  const settings = await readOrderSettings();
  const { secret } = paymentKeys(settings);
  if (!secret || !settings.cardEnabled) {
    return { kind: "unavailable", reason: "noKey" };
  }

  const current = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      status: true,
      paymentStatus: true,
      payments: {
        where: { status: "pending", checkoutUrl: { not: null } },
        orderBy: { id: "desc" },
        take: 1,
        select: { checkoutUrl: true, createdAt: true },
      },
    },
  });
  if (!current) return { kind: "closed" };
  if (current.paymentStatus === "paid") return { kind: "paid" };
  if (current.status !== "awaitingPayment") return { kind: "closed" };

  const open = current.payments[0];
  if (
    reuse &&
    open?.checkoutUrl &&
    Date.now() - open.createdAt.getTime() < REUSE_PAGE_FOR
  ) {
    return { kind: "redirect", url: open.checkoutUrl };
  }

  // A payment made on an earlier page must not be followed by a second one.
  await refreshOrderPayments(orderId);

  const created = await prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        status: true,
        paymentStatus: true,
        total: true,
        locale: true,
        idempotencyKey: true,
        customerName: true,
        customerPhone: true,
        payments: {
          orderBy: { id: "desc" },
          take: 1,
          select: { status: true, createdAt: true, checkoutUrl: true },
        },
      },
    });
    if (order.paymentStatus === "paid") return { kind: "paid" } as const;
    if (order.status !== "awaitingPayment") return { kind: "closed" } as const;
    const last = order.payments[0];
    if (
      last?.status === "pending" &&
      Date.now() - last.createdAt.getTime() < SAME_PRESS
    ) {
      return last.checkoutUrl
        ? ({ kind: "redirect", url: last.checkoutUrl } as const)
        : ({ kind: "unavailable", reason: "busy" } as const);
    }
    const attempt = await tx.paymentAttempt.create({
      data: {
        orderId,
        reference: newReference(orderId),
        amount: toAgorot(order.total),
      },
      select: { id: true, reference: true, amount: true },
    });
    return { kind: "new", attempt, order } as const;
  });
  if (created.kind !== "new") return created;

  const { attempt, order } = created;
  const [firstName, ...rest] = order.customerName.split(/\s+/);
  try {
    const page = await startPayment(secret, {
      amount: attempt.amount,
      reference: attempt.reference,
      callbackUrl: `${baseUrl}/api/payments/lahza/callback`,
      cancelUrl: `${baseUrl}${orderPath(order)}`,
      mobile: order.customerPhone,
      firstName: firstName || order.customerName,
      lastName: rest.join(" ") || firstName || order.customerName,
      metadata: { order: orderId },
    });
    await prisma.$transaction([
      prisma.paymentAttempt.update({
        where: { id: attempt.id },
        data: { checkoutUrl: page.url },
      }),
      prisma.orderEvent.create({
        data: { orderId, kind: "paymentStarted", note: attempt.reference },
      }),
    ]);
    return { kind: "redirect", url: page.url };
  } catch (error) {
    if (!(error instanceof LahzaError)) throw error;
    console.error(error.message);
    await prisma.paymentAttempt.update({
      where: { id: attempt.id },
      data: { status: "failed", gatewayResponse: `Not opened: ${error.reason}` },
    });
    return { kind: "unavailable", reason: "lahza" };
  }
}

/** Looks one payment up by its reference and settles it. */
export async function checkReference(reference: string) {
  const attempt = await prisma.paymentAttempt.findUnique({
    where: { reference },
    select: { ...attemptFields, order: { select: { locale: true, idempotencyKey: true } } },
  });
  if (!attempt) return null;
  const { secret } = paymentKeys(await readOrderSettings());
  if (secret) {
    try {
      await settle(attempt, await verifyPayment(secret, reference));
    } catch (error) {
      if (!(error instanceof LahzaError)) throw error;
      console.error(error.message);
    }
  }
  return attempt;
}

// ── The background check ─────────────────────────────────────────────────────

/**
 * Catches every payment whose news never arrived: the customer closed the tab
 * on Lahza's page, the phone lost signal, or this server was down when the
 * webhook came (a power cut). Closes card orders that were never paid.
 *
 * Runs every two minutes from instrumentation.ts, whenever someone opens the
 * orders in the console, and from /api/cron/payments if a scheduler calls it.
 */
export async function sweepPayments(): Promise<{ checked: number; expired: number }> {
  const settings = await readOrderSettings();
  const { secret } = paymentKeys(settings);
  const now = Date.now();
  let checked = 0;
  let expired = 0;

  if (secret) {
    // Young attempts every minute, older ones every ten, recent losers twice
    // an hour in case a second card worked.
    const due = await prisma.paymentAttempt.findMany({
      where: {
        checkoutUrl: { not: null },
        OR: [
          {
            status: "pending",
            createdAt: { gt: new Date(now - 15 * MINUTE) },
            OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(now - MINUTE) } }],
          },
          {
            status: "pending",
            createdAt: { lte: new Date(now - 15 * MINUTE) },
            OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(now - 10 * MINUTE) } }],
          },
          {
            status: { in: ["failed", "abandoned"] },
            createdAt: { gt: new Date(now - 24 * 60 * MINUTE) },
            OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(now - 30 * MINUTE) } }],
          },
        ],
      },
      select: attemptFields,
      orderBy: { checkedAt: "asc" },
      take: 25,
    });
    for (const attempt of due) {
      try {
        await settle(attempt, await verifyPayment(secret, attempt.reference));
        checked++;
      } catch (error) {
        if (!(error instanceof LahzaError)) throw error;
        console.error(error.message);
        break; // Lahza is not answering; the next sweep tries again.
      }
    }
  }

  const overdue = await prisma.order.findMany({
    where: {
      status: "awaitingPayment",
      createdAt: { lt: new Date(now - PAYMENT_WINDOW) },
      // Money did move, just not the right amount: the owner decides.
      payments: { none: { status: "mismatch" } },
    },
    select: { id: true },
    take: 25,
  });
  for (const { id } of overdue) {
    // Only close what Lahza confirms is unpaid. Without an answer, wait.
    if (secret && !(await refreshOrderPayments(id))) continue;
    const closed = await prisma.$transaction(async (tx) => {
      await lockOrder(tx, id);
      const changed = await tx.order.updateMany({
        where: { id, status: "awaitingPayment", paymentStatus: { not: "paid" } },
        data: {
          status: "cancelled",
          paymentStatus: "failed",
          cancelledAt: new Date(),
        },
      });
      if (changed.count === 0) return false;
      await tx.paymentAttempt.updateMany({
        where: { orderId: id, status: "pending" },
        data: { status: "abandoned" },
      });
      await tx.orderEvent.create({ data: { orderId: id, kind: "expired" } });
      return true;
    });
    if (closed) expired++;
  }

  // Old rate-limit records.
  await prisma.authAttempt.deleteMany({
    where: { createdAt: { lt: new Date(now - 24 * 60 * MINUTE) } },
  });

  return { checked, expired };
}

let running: Promise<unknown> | null = null;
let lastRun = 0;

/** `sweepPayments`, at most every 45 seconds in this server, never twice at once. */
export function sweepSoon(): Promise<unknown> {
  if (running || Date.now() - lastRun < 45_000) return running ?? Promise.resolve();
  lastRun = Date.now();
  running = sweepPayments()
    .catch((error) => console.error("Payment check failed:", error))
    .finally(() => {
      running = null;
    });
  return running;
}

/**
 * The customer gave up on the card and pays the driver instead. A card
 * payment that still goes through afterwards wins (see `settle`), so nobody
 * pays twice.
 */
export async function switchToCash(
  orderId: number,
): Promise<"done" | "paid" | "closed" | "cashOff"> {
  const settings = await readOrderSettings();
  if (!settings.cashEnabled) return "cashOff";
  await refreshOrderPayments(orderId);
  return prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    const order = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        status: true,
        paymentStatus: true,
        customerPhone: true,
        customerName: true,
      },
    });
    if (order.paymentStatus === "paid") return "paid";
    if (order.status !== "awaitingPayment") return "closed";
    const customerId = await confirmCustomer(tx, order);
    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentMethod: "cash",
        paymentStatus: "unpaid",
        status: "new",
        confirmedAt: new Date(),
        customerId,
      },
    });
    await tx.orderEvent.createMany({
      data: [
        { orderId, kind: "switchedToCash" },
        {
          orderId,
          kind: "statusChanged",
          fromStatus: "awaitingPayment",
          toStatus: "new",
        },
      ],
    });
    return "done";
  });
}
