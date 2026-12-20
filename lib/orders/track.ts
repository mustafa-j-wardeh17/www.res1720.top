import "server-only";
import { sha256 } from "@/lib/auth/crypto";
import { prisma } from "@/lib/prisma";
import { toAgorot } from "@/lib/money";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/generated/prisma/enums";
import { readOrderSettings, cardReady } from "@/lib/orders/rules";
import { PAYMENT_WINDOW } from "@/lib/orders/payments";

/**
 * A customer's view of one of their orders, found by the secret in its link.
 * Only what they told the shop and what they are paying: nothing about the
 * kitchen, the device or the network.
 */

const TOKEN = /^[A-Za-z0-9_-]{32}$/;

export async function orderIdByToken(token: string): Promise<number | null> {
  if (!TOKEN.test(token)) return null;
  const row = await prisma.order.findUnique({
    where: { tokenHash: sha256(token) },
    select: { id: true },
  });
  return row?.id ?? null;
}

export interface TrackedOrder {
  id: number;
  status: OrderStatus;
  type: "delivery" | "pickup";
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  name: string;
  phone: string;
  /** The branch cooking it: where to pick it up, and whom to call. */
  branch: {
    name: { en: string; ar: string };
    address: { en: string; ar: string };
    phone: string | null;
    whatsapp: string | null;
  } | null;
  area: { en: string; ar: string } | null;
  address: string | null;
  scheduledFor: string | null;
  notes: string | null;
  createdAt: string;
  confirmedAt: string | null;
  items: {
    name: { en: string; ar: string };
    options: { en: string; ar: string };
    qty: number;
    unit: number;
    finalUnit: number;
    percent: number;
    total: number;
  }[];
  /** Agorot. */
  money: {
    subtotal: number;
    productDiscount: number;
    orderDiscount: number;
    orderDiscountSource: "campaign" | "customer" | null;
    deliveryFee: number;
    deliveryWaived: number | null;
    total: number;
  };
  /** The latest card attempt's outcome, while payment is still open. */
  lastPayment: "pending" | "failed" | null;
  /** When an unpaid card order closes, while it is open. */
  payBy: string | null;
  canPayCard: boolean;
  canPayCash: boolean;
  /** A change the page should notice: bumps on every update. */
  version: string;
}

export async function trackOrder(id: number): Promise<TrackedOrder | null> {
  const row = await prisma.order.findUnique({
    where: { id },
    include: {
      items: { orderBy: { id: "asc" } },
      branch: {
        select: {
          nameEn: true,
          nameAr: true,
          addressEn: true,
          addressAr: true,
          phone: true,
          whatsapp: true,
        },
      },
      payments: {
        orderBy: { id: "desc" },
        take: 1,
        select: { status: true },
      },
    },
  });
  if (!row) return null;
  const settings = await readOrderSettings();
  const awaiting = row.status === "awaitingPayment";
  const last = row.payments[0]?.status;

  return {
    id: row.id,
    status: row.status,
    type: row.type,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    name: row.customerName,
    phone: row.customerPhone,
    branch: row.branch
      ? {
          name: { en: row.branch.nameEn, ar: row.branch.nameAr },
          address: { en: row.branch.addressEn, ar: row.branch.addressAr },
          phone: row.branch.phone,
          whatsapp: row.branch.whatsapp,
        }
      : null,
    area:
      row.areaNameEn && row.areaNameAr
        ? { en: row.areaNameEn, ar: row.areaNameAr }
        : null,
    address: row.address,
    scheduledFor: row.scheduledFor?.toISOString() ?? null,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    items: row.items.map((item) => ({
      name: { en: item.nameEn, ar: item.nameAr },
      options: { en: item.optionsEn, ar: item.optionsAr },
      qty: item.qty,
      unit: toAgorot(item.unitPrice),
      finalUnit: toAgorot(item.finalUnitPrice),
      percent: item.discountPercent,
      total: toAgorot(item.lineTotal),
    })),
    money: {
      subtotal: toAgorot(row.itemsSubtotal),
      productDiscount: toAgorot(row.productDiscount),
      orderDiscount: toAgorot(row.orderDiscount),
      orderDiscountSource:
        row.orderDiscountSource === "campaign" ||
        row.orderDiscountSource === "customer"
          ? row.orderDiscountSource
          : null,
      deliveryFee: toAgorot(row.deliveryFee),
      deliveryWaived:
        row.deliveryFeeWaived === null ? null : toAgorot(row.deliveryFeeWaived),
      total: toAgorot(row.total),
    },
    lastPayment:
      awaiting && last === "pending"
        ? "pending"
        : awaiting && (last === "failed" || last === "abandoned")
          ? "failed"
          : null,
    payBy: awaiting
      ? new Date(row.createdAt.getTime() + PAYMENT_WINDOW).toISOString()
      : null,
    canPayCard: awaiting && cardReady(settings),
    canPayCash: awaiting && settings.cashEnabled,
    version: `${row.status}|${row.paymentStatus}|${last ?? ""}|${row.updatedAt.getTime()}`,
  };
}
