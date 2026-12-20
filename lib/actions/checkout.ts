"use server";

import { requestBaseUrl, requestOrigin } from "@/lib/auth/request";
import { limits, takeAttempt } from "@/lib/auth/throttle";
import { normalizePhone } from "@/lib/phone";
import {
  orderDraftSchema,
  type CheckoutError,
  type OrderDraft,
  type PlaceResult,
} from "@/lib/schemas/checkout";
import { customerPercent, placeOrder } from "@/lib/orders/place";
import {
  beginCardPayment,
  orderPath,
  switchToCash,
} from "@/lib/orders/payments";
import { toAgorot } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { orderIdByToken } from "@/lib/orders/track";

/**
 * What the storefront's checkout and order pages can ask of the server. No
 * sign-in: the customer's phone number and the secret in their order's link
 * are all there is, so every answer is limited to what those already reveal.
 */

export async function submitOrder(input: OrderDraft): Promise<PlaceResult> {
  const parsed = orderDraftSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: "invalid",
      field: issue?.path[0] === undefined ? undefined : String(issue.path[0]),
    };
  }
  try {
    return await placeOrder(parsed.data, await requestBaseUrl());
  } catch (error) {
    console.error("Placing an order failed:", error);
    return { ok: false, error: "server" };
  }
}

/** A returning customer's own discount, shown before they order. */
export async function lookupPerk(phone: string): Promise<{ percent: number }> {
  const normal = normalizePhone(String(phone));
  if (!normal) return { percent: 0 };
  const { ip } = await requestOrigin();
  if (!(await takeAttempt(limits.perk(ip)))) return { percent: 0 };
  return { percent: await customerPercent(normal) };
}

export type PayResult =
  | { ok: true; redirect: string | null }
  | { ok: false; error: CheckoutError | "paid" | "closed" };

/** "Pay now" on the order's page. */
export async function payByCard(token: string): Promise<PayResult> {
  const orderId = await orderIdByToken(String(token));
  if (!orderId) return { ok: false, error: "invalid" };
  const { ip } = await requestOrigin();
  if (!(await takeAttempt(limits.payment(orderId, ip)))) {
    return { ok: false, error: "throttled" };
  }
  try {
    const pay = await beginCardPayment(orderId, await requestBaseUrl(), {
      reuse: true,
    });
    switch (pay.kind) {
      case "redirect":
        return { ok: true, redirect: pay.url };
      case "paid":
        return { ok: true, redirect: null };
      case "closed":
        return { ok: false, error: "closed" };
      default:
        return {
          ok: false,
          error: pay.reason === "noKey" ? "cardOff" : "server",
        };
    }
  } catch (error) {
    console.error("Opening a payment failed:", error);
    return { ok: false, error: "server" };
  }
}

/** "Pay cash on delivery instead" on the order's page. */
export async function payByCash(token: string): Promise<PayResult> {
  const orderId = await orderIdByToken(String(token));
  if (!orderId) return { ok: false, error: "invalid" };
  try {
    const done = await switchToCash(orderId);
    if (done === "done" || done === "paid") return { ok: true, redirect: null };
    return { ok: false, error: done === "cashOff" ? "cashOff" : "closed" };
  } catch (error) {
    console.error("Switching to cash failed:", error);
    return { ok: false, error: "server" };
  }
}

/**
 * Whether an order this browser sent went through, when the answer never came
 * back (the connection dropped, the phone died). Only the browser that chose
 * the order's key can ask, and only with the same phone number.
 */
export async function recoverOrder(
  key: string,
  phone: string,
): Promise<{ id: number; path: string; total: number } | null> {
  const normal = normalizePhone(String(phone));
  if (!normal || !/^[A-Za-z0-9-]{16,64}$/.test(String(key))) return null;
  const order = await prisma.order.findUnique({
    where: { idempotencyKey: key },
    select: {
      id: true,
      customerPhone: true,
      locale: true,
      idempotencyKey: true,
      total: true,
    },
  });
  if (!order || order.customerPhone !== normal) return null;
  return { id: order.id, path: orderPath(order), total: toAgorot(order.total) };
}
