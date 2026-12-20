"use server";

import { z } from "zod";
import { adminAllowed, requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import type { OrderStatus } from "@/lib/generated/prisma/enums";
import { allowedMoves } from "@/lib/orders/status";
import { refreshOrderPayments } from "@/lib/orders/payments";
import { inScope } from "@/lib/branches/scope";
import { orderScopeWhere } from "@/lib/branches/where";
import type { Result } from "./result";

const moveSchema = z.object({
  id: z.number().int().positive(),
  /** The status the person saw, so two people cannot both move it. */
  from: z.string(),
  to: z.enum(["new", "preparing", "outForDelivery", "ready", "completed", "cancelled"]),
  reason: z.string().trim().max(300).optional(),
});

/** Moves an order along: accepted, cooking, on its way, done — or cancelled. */
export async function moveOrder(input: z.input<typeof moveSchema>): Promise<Result> {
  const user = await requirePermission("orders", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { id, from, to, reason } = parsed.data;

  // Another branch's order: as if it did not exist.
  const order = await prisma.order.findFirst({
    where: { id, ...orderScopeWhere(user.branches) },
    select: { type: true, status: true, paymentMethod: true },
  });
  if (!order) return { error: "notFound" };
  if (order.status !== from) return { error: "stale" };
  if (!allowedMoves(order.type, order.status).includes(to)) {
    return { error: "badMove" };
  }

  const now = new Date();
  const done = await prisma.$transaction(async (tx) => {
    const changed = await tx.order.updateMany({
      // Only if nobody moved it meanwhile.
      where: { id, status: order.status as OrderStatus },
      data: {
        status: to,
        ...(to === "completed" && {
          completedAt: now,
          // The driver or the counter took the cash.
          ...(order.paymentMethod === "cash" && {
            paymentStatus: "paid",
            paidAt: now,
          }),
        }),
        ...(to === "cancelled" && {
          cancelledAt: now,
          cancelReason: reason || null,
        }),
        ...(order.status === "completed" && { completedAt: null }),
      },
    });
    if (changed.count === 0) return false;
    await tx.orderEvent.create({
      data: {
        orderId: id,
        kind: "statusChanged",
        fromStatus: order.status,
        toStatus: to,
        userId: user.id,
        note: to === "cancelled" ? reason || null : null,
      },
    });
    return true;
  });
  return done ? {} : { error: "stale" };
}

/** "Check with Lahza" on an order whose card payment is still open. */
export async function recheckPayment(id: number): Promise<Result> {
  const user = await requirePermission("orders", "read");
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!Number.isInteger(id) || id <= 0) return { error: "invalid" };
  const visible = await prisma.order.count({
    where: { id, ...orderScopeWhere(user.branches) },
  });
  if (!visible) return { error: "notFound" };
  const reached = await refreshOrderPayments(id);
  return reached ? {} : { error: "keyUnreachable" };
}

const transferSchema = z.object({
  id: z.number().int().positive(),
  /** The branch the person saw, so two people cannot both hand it on. */
  from: z.number().int().positive().nullable(),
  to: z.number().int().positive(),
  reason: z.string().trim().max(200).optional(),
});

/**
 * Hands an order to another branch: the customer picked the wrong one, or a
 * kitchen is overwhelmed. Both branches must be the person's own, and the
 * order still open. The price stays as charged: the delivery area is the
 * customer's, not the kitchen's.
 */
export async function transferOrder(
  input: z.input<typeof transferSchema>,
): Promise<Result> {
  const user = await requirePermission("orders", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { id, from, to, reason } = parsed.data;
  if (from === to || !inScope(user.branches, to)) return { error: "notAllowed" };

  const [order, target] = await Promise.all([
    prisma.order.findFirst({
      where: { id, ...orderScopeWhere(user.branches) },
      select: {
        status: true,
        branchId: true,
        branch: { select: { nameEn: true, nameAr: true } },
      },
    }),
    prisma.branch.findFirst({
      where: { id: to, active: true },
      select: { nameEn: true, nameAr: true },
    }),
  ]);
  if (!order) return { error: "notFound" };
  if (!target) return { error: "branchGone" };
  if (order.branchId !== from) return { error: "stale" };
  if (order.status === "completed" || order.status === "cancelled") {
    return { error: "badMove" };
  }

  const done = await prisma.$transaction(async (tx) => {
    const changed = await tx.order.updateMany({
      where: { id, branchId: from },
      data: { branchId: to },
    });
    if (changed.count === 0) return false;
    await tx.orderEvent.create({
      data: {
        orderId: id,
        kind: "branchChanged",
        userId: user.id,
        // Names as they were: a branch renamed later still reads right here.
        note: JSON.stringify({
          from: order.branch
            ? { en: order.branch.nameEn, ar: order.branch.nameAr }
            : null,
          to: { en: target.nameEn, ar: target.nameAr },
          ...(reason && { reason: reason.slice(0, 60) }),
        }),
      },
    });
    return true;
  });
  return done ? {} : { error: "stale" };
}
