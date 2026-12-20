import "server-only";
import { prisma } from "@/lib/prisma";
import { toAgorot } from "@/lib/money";
import { dayOf, paymentKeys, readOrderSettings } from "@/lib/orders/rules";
import type { Bilingual } from "@/lib/types";
import type { BadgeTone } from "@/lib/generated/prisma/enums";

/**
 * Settings → Ordering, Delivery and Discounts, as the owner's browser may see
 * them. The secret key never leaves the server: only its last four characters.
 */

export interface OrderSettingsView {
  ordersOpen: boolean;
  pickupEnabled: boolean;
  cashEnabled: boolean;
  cardEnabled: boolean;
  lahza: {
    publicKey: string | null;
    /** `sk_test_••••Ab12`, or null without one. */
    secretHint: string | null;
    source: "settings" | "environment" | null;
    publicSource: "settings" | "environment" | null;
    mode: "test" | "live" | null;
  };
  freeDeliveryOverEnabled: boolean;
  /** ₪ */
  freeDeliveryOver: number | null;
  freeDeliveryPeriodEnabled: boolean;
  freeDeliveryFrom: string | null;
  freeDeliveryUntil: string | null;
  orderDiscountEnabled: boolean;
  orderDiscountKind: "percent" | "amount";
  orderDiscountValue: number;
  orderDiscountMinimum: number | null;
  orderDiscountFrom: string | null;
  orderDiscountUntil: string | null;
  productDiscountsEnabled: boolean;
  productDiscountsFrom: string | null;
  productDiscountsUntil: string | null;
}

export interface AreaView {
  id: number;
  nameEn: string;
  nameAr: string;
  /** ₪ */
  fee: number;
  /** The branch that delivers there; null = the nearest one. */
  branchId: number | null;
  active: boolean;
  orders: number;
}

export interface DiscountProduct {
  id: number;
  name: Bilingual;
  category: Bilingual;
  /** For the category filter. */
  categorySlug: string;
  /** The badge it wears, for the badge filter; null for none. */
  badge: { slug: string; name: Bilingual; tone: BadgeTone } | null;
  /** Agorot, the base price. */
  price: number;
  live: boolean;
  /** 0 when not on sale. */
  percent: number;
}

const hint = (key: string) => `${key.slice(0, 8)}••••${key.slice(-4)}`;

export async function getOrderSettingsView(): Promise<OrderSettingsView> {
  const s = await readOrderSettings();
  const keys = paymentKeys(s);
  return {
    ordersOpen: s.ordersOpen,
    pickupEnabled: s.pickupEnabled,
    cashEnabled: s.cashEnabled,
    cardEnabled: s.cardEnabled,
    lahza: {
      publicKey: keys.public,
      secretHint: keys.secret ? hint(keys.secret) : null,
      source: keys.source,
      publicSource: s.lahzaPublicKey ? "settings" : keys.public ? "environment" : null,
      mode: keys.mode,
    },
    freeDeliveryOverEnabled: s.freeDeliveryOverEnabled,
    freeDeliveryOver: s.freeDeliveryOver === null ? null : Number(s.freeDeliveryOver),
    freeDeliveryPeriodEnabled: s.freeDeliveryPeriodEnabled,
    freeDeliveryFrom: dayOf(s.freeDeliveryFrom),
    freeDeliveryUntil: dayOf(s.freeDeliveryUntil),
    orderDiscountEnabled: s.orderDiscountEnabled,
    orderDiscountKind: s.orderDiscountKind,
    orderDiscountValue: Number(s.orderDiscountValue),
    orderDiscountMinimum:
      s.orderDiscountMinimum === null ? null : Number(s.orderDiscountMinimum),
    orderDiscountFrom: dayOf(s.orderDiscountFrom),
    orderDiscountUntil: dayOf(s.orderDiscountUntil),
    productDiscountsEnabled: s.productDiscountsEnabled,
    productDiscountsFrom: dayOf(s.productDiscountsFrom),
    productDiscountsUntil: dayOf(s.productDiscountsUntil),
  };
}

export async function getAreasView(): Promise<AreaView[]> {
  const rows = await prisma.deliveryArea.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { _count: { select: { orders: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    fee: Number(row.fee),
    branchId: row.branchId,
    active: row.active,
    orders: row._count.orders,
  }));
}

export async function getDiscountProducts(): Promise<DiscountProduct[]> {
  const rows = await prisma.menuItem.findMany({
    orderBy: [{ category: { sortOrder: "asc" } }, { id: "asc" }],
    select: {
      id: true,
      nameEn: true,
      nameAr: true,
      price: true,
      status: true,
      category: { select: { slug: true, nameEn: true, nameAr: true } },
      badge: { select: { slug: true, nameEn: true, nameAr: true, tone: true } },
      discount: { select: { percent: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    name: { en: row.nameEn, ar: row.nameAr },
    category: { en: row.category.nameEn, ar: row.category.nameAr },
    categorySlug: row.category.slug,
    badge: row.badge
      ? { slug: row.badge.slug, name: { en: row.badge.nameEn, ar: row.badge.nameAr }, tone: row.badge.tone }
      : null,
    price: toAgorot(row.price),
    live: row.status === "live",
    percent: row.discount?.percent ?? 0,
  }));
}
