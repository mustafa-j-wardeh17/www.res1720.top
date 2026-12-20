"use server";

import { z } from "zod";
import { encrypt } from "@/lib/auth/crypto";
import { adminAllowed, requireOwner } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import {
  checkKey,
  keyMode,
  PUBLIC_KEY,
  SECRET_KEY,
} from "@/lib/payments/lahza";
import {
  ORDER_SETTINGS_ID,
  paymentKeys,
  readOrderSettings,
} from "@/lib/orders/rules";
import type { Failure, Result } from "./result";
import { forgetHot } from "@/lib/hot-cache";

/**
 * Settings → Ordering, Delivery and Discounts. The owner's alone: these decide
 * what every customer pays and how.
 */

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable();
/** ₪ with at most two decimals. */
const shekels = z
  .number()
  .min(0)
  .max(100_000)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6);

const toDate = (value: string | null) =>
  value ? new Date(`${value}T00:00:00Z`) : null;
const decimal = (value: number | null) =>
  value === null ? null : new Prisma.Decimal(value.toFixed(2));

function rangeFails(from: string | null, until: string | null, field: string): Failure | null {
  return from && until && from > until ? { error: "badRange", field } : null;
}

async function save(data: Prisma.OrderSettingsUpdateInput & Prisma.OrderSettingsCreateInput) {
  await prisma.orderSettings.upsert({
    where: { id: ORDER_SETTINGS_ID },
    create: { ...data, id: ORDER_SETTINGS_ID },
    update: data,
  });
  forgetHot();
}

// ── Ordering and payment methods ─────────────────────────────────────────────

const orderingSchema = z.object({
  ordersOpen: z.boolean(),
  pickupEnabled: z.boolean(),
  cashEnabled: z.boolean(),
  cardEnabled: z.boolean(),
});

export async function saveOrdering(
  input: z.input<typeof orderingSchema>,
): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = orderingSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const data = parsed.data;
  if (!data.cashEnabled && !data.cardEnabled) {
    return { error: "noPayment", field: "cashEnabled" };
  }
  if (data.cardEnabled && !paymentKeys(await readOrderSettings()).secret) {
    return { error: "noKey", field: "cardEnabled" };
  }
  await save(data);
  return {};
}

const keysSchema = z.object({
  /** "" = use LAHZA_PUBLIC_KEY from the server. */
  publicKey: z.string().trim().max(120),
  /** "" = keep the one saved. */
  secretKey: z.string().trim().max(200),
});

/** Saves Lahza keys after Lahza has accepted the secret one. */
export async function saveLahzaKeys(
  input: z.input<typeof keysSchema>,
): Promise<Result<{ mode: "test" | "live" }>> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = keysSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid" };
  const { publicKey, secretKey } = parsed.data;
  if (publicKey && !PUBLIC_KEY.test(publicKey)) {
    return { error: "keyShape", field: "publicKey" };
  }
  if (secretKey && !SECRET_KEY.test(secretKey)) {
    return { error: "keyShape", field: "secretKey" };
  }

  const settings = await readOrderSettings();
  const secret = secretKey || paymentKeys(settings).secret;
  if (!secret) return { error: "noKey", field: "secretKey" };
  // A test public key with a live secret one is a mistake waiting to happen.
  if (publicKey && keyMode(publicKey) !== keyMode(secret)) {
    return { error: "keyMismatch", field: "publicKey" };
  }
  if (secretKey) {
    const answer = await checkKey(secretKey);
    if (answer === "key" || answer === "rejected") {
      return { error: "keyRejected", field: "secretKey" };
    }
    if (answer === "unreachable") return { error: "keyUnreachable" };
  }
  await save({
    lahzaPublicKey: publicKey || null,
    ...(secretKey && { lahzaSecretKey: encrypt(secretKey, "lahza") }),
  });
  return { mode: keyMode(secret) };
}

/** Forgets the saved keys: the server's environment keys apply again. */
export async function clearLahzaKeys(): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  await save({ lahzaPublicKey: null, lahzaSecretKey: null });
  const settings = await readOrderSettings();
  if (settings.cardEnabled && !paymentKeys(settings).secret) {
    await save({ cardEnabled: false });
  }
  return {};
}

/** "Test the connection". */
export async function testLahza(): Promise<Result<{ mode: "test" | "live" }>> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const { secret } = paymentKeys(await readOrderSettings());
  if (!secret) return { error: "noKey" };
  const answer = await checkKey(secret);
  if (answer === "ok") return { mode: keyMode(secret) };
  return { error: answer === "unreachable" ? "keyUnreachable" : "keyRejected" };
}

// ── Delivery ─────────────────────────────────────────────────────────────────

const deliverySchema = z.object({
  freeDeliveryOverEnabled: z.boolean(),
  freeDeliveryOver: shekels.nullable(),
  freeDeliveryPeriodEnabled: z.boolean(),
  freeDeliveryFrom: day,
  freeDeliveryUntil: day,
});

export async function saveDeliveryRules(
  input: z.input<typeof deliverySchema>,
): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = deliverySchema.safeParse(input);
  if (!parsed.success) return { error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const d = parsed.data;
  if (d.freeDeliveryOverEnabled && !d.freeDeliveryOver) {
    return { error: "invalid", field: "freeDeliveryOver" };
  }
  if (d.freeDeliveryPeriodEnabled && (!d.freeDeliveryFrom || !d.freeDeliveryUntil)) {
    return { error: "invalid", field: d.freeDeliveryFrom ? "freeDeliveryUntil" : "freeDeliveryFrom" };
  }
  const range = rangeFails(d.freeDeliveryFrom, d.freeDeliveryUntil, "freeDeliveryUntil");
  if (range) return range;
  await save({
    freeDeliveryOverEnabled: d.freeDeliveryOverEnabled,
    freeDeliveryOver: decimal(d.freeDeliveryOver),
    freeDeliveryPeriodEnabled: d.freeDeliveryPeriodEnabled,
    freeDeliveryFrom: toDate(d.freeDeliveryFrom),
    freeDeliveryUntil: toDate(d.freeDeliveryUntil),
  });
  return {};
}

const areaSchema = z.object({
  id: z.number().int().positive().nullable(),
  nameEn: z.string().trim().min(1).max(80),
  nameAr: z.string().trim().min(1).max(80),
  fee: shekels,
  /** Null: the nearest branch to the customer delivers. */
  branchId: z.number().int().positive().nullable(),
  active: z.boolean(),
});

export async function saveArea(
  input: z.input<typeof areaSchema>,
): Promise<Result<{ id: number }>> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = areaSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const { id, fee, ...rest } = parsed.data;
  if (
    rest.branchId !== null &&
    !(await prisma.branch.count({ where: { id: rest.branchId } }))
  ) {
    return { error: "branchGone", field: "branchId" };
  }
  const data = { ...rest, fee: new Prisma.Decimal(fee.toFixed(2)) };
  if (id) {
    const changed = await prisma.deliveryArea.updateMany({ where: { id }, data });
    return changed.count ? { id } : { error: "stale" };
  }
  const last = await prisma.deliveryArea.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.deliveryArea.create({
    data: { ...data, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    select: { id: true },
  });
  return { id: created.id };
}

/** Orders keep their own copy of the area's name and fee, so deleting is safe. */
export async function deleteArea(id: number): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!Number.isInteger(id)) return { error: "invalid" };
  const removed = await prisma.deliveryArea.deleteMany({ where: { id } });
  return removed.count ? {} : { error: "stale" };
}

export async function orderAreas(ids: number[]): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!Array.isArray(ids) || ids.length > 500 || !ids.every(Number.isInteger)) {
    return { error: "invalid" };
  }
  await prisma.$transaction(
    ids.map((id, sortOrder) =>
      prisma.deliveryArea.updateMany({ where: { id }, data: { sortOrder } }),
    ),
  );
  return {};
}

// ── Discounts ────────────────────────────────────────────────────────────────

const discountSchema = z.object({
  orderDiscountEnabled: z.boolean(),
  orderDiscountKind: z.enum(["percent", "amount"]),
  orderDiscountValue: shekels,
  orderDiscountMinimum: shekels.nullable(),
  orderDiscountFrom: day,
  orderDiscountUntil: day,
  productDiscountsEnabled: z.boolean(),
  productDiscountsFrom: day,
  productDiscountsUntil: day,
  products: z
    .array(
      z.object({
        id: z.number().int().positive(),
        percent: z.number().int().min(1).max(90),
      }),
    )
    .max(1000),
});

export async function saveDiscounts(
  input: z.input<typeof discountSchema>,
): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = discountSchema.safeParse(input);
  if (!parsed.success) return { error: "invalid", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const d = parsed.data;
  if (d.orderDiscountEnabled) {
    const value = d.orderDiscountValue;
    if (
      value <= 0 ||
      (d.orderDiscountKind === "percent" && (!Number.isInteger(value) || value > 90))
    ) {
      return { error: "invalid", field: "orderDiscountValue" };
    }
  }
  const range =
    rangeFails(d.orderDiscountFrom, d.orderDiscountUntil, "orderDiscountUntil") ??
    rangeFails(d.productDiscountsFrom, d.productDiscountsUntil, "productDiscountsUntil");
  if (range) return range;
  if (d.productDiscountsEnabled && d.products.length === 0) {
    return { error: "invalid", field: "products" };
  }

  const existing = await prisma.menuItem.findMany({
    where: { id: { in: d.products.map((p) => p.id) } },
    select: { id: true },
  });
  const known = new Set(existing.map((row) => row.id));
  const products = d.products.filter((p) => known.has(p.id));

  await prisma.$transaction([
    prisma.orderSettings.upsert({
      where: { id: ORDER_SETTINGS_ID },
      create: { id: ORDER_SETTINGS_ID },
      update: {},
    }),
    prisma.orderSettings.update({
      where: { id: ORDER_SETTINGS_ID },
      data: {
        orderDiscountEnabled: d.orderDiscountEnabled,
        orderDiscountKind: d.orderDiscountKind,
        orderDiscountValue: new Prisma.Decimal(d.orderDiscountValue.toFixed(2)),
        orderDiscountMinimum: decimal(d.orderDiscountMinimum),
        orderDiscountFrom: toDate(d.orderDiscountFrom),
        orderDiscountUntil: toDate(d.orderDiscountUntil),
        productDiscountsEnabled: d.productDiscountsEnabled,
        productDiscountsFrom: toDate(d.productDiscountsFrom),
        productDiscountsUntil: toDate(d.productDiscountsUntil),
      },
    }),
    prisma.productDiscount.deleteMany({}),
    prisma.productDiscount.createMany({
      data: products.map((p) => ({ menuItemId: p.id, percent: p.percent })),
    }),
  ]);
  // Today's discounts show on the storefront from its next page view.
  forgetHot();
  return {};
}
