import "server-only";
import { decrypt } from "@/lib/auth/crypto";
import { prisma } from "@/lib/prisma";
import { toAgorot } from "@/lib/money";
import type { PricingRules } from "@/lib/pricing";
import { shopDay } from "@/lib/orders/schedule";
import { keyMode, PUBLIC_KEY, SECRET_KEY } from "@/lib/payments/lahza";
import { Prisma, type OrderSettings } from "@/lib/generated/prisma/client";
import { hot } from "@/lib/hot-cache";

/**
 * The owner's ordering rules (Settings → Ordering, Delivery, Discounts), read
 * fresh every time: a discount that ends at midnight ends at midnight, and a
 * switched-off payment method is gone from the next checkout on.
 */

export const ORDER_SETTINGS_ID = 1;

/** Everything off, cash on, as a fresh install starts. */
const DEFAULTS: OrderSettings = {
  id: ORDER_SETTINGS_ID,
  ordersOpen: true,
  pickupEnabled: true,
  cashEnabled: true,
  cardEnabled: false,
  lahzaPublicKey: null,
  lahzaSecretKey: null,
  freeDeliveryOverEnabled: false,
  freeDeliveryOver: null,
  freeDeliveryPeriodEnabled: false,
  freeDeliveryFrom: null,
  freeDeliveryUntil: null,
  orderDiscountEnabled: false,
  orderDiscountKind: "percent",
  orderDiscountValue: new Prisma.Decimal(0),
  orderDiscountMinimum: null,
  orderDiscountFrom: null,
  orderDiscountUntil: null,
  productDiscountsEnabled: false,
  productDiscountsFrom: null,
  productDiscountsUntil: null,
  updatedAt: new Date(0),
};

export async function readOrderSettings(): Promise<OrderSettings> {
  const row = await prisma.orderSettings.findUnique({
    where: { id: ORDER_SETTINGS_ID },
  });
  return row ?? DEFAULTS;
}

/**
 * The same, held for a few seconds (lib/hot-cache.ts) — for the storefront
 * layout, which wants today's discounts on every page view. The checkout and
 * the payment webhook read fresh.
 */
export const readOrderSettingsHot = () =>
  hot("order-settings", 5_000, readOrderSettings);

/** A `@db.Date` column as `2026-12-15`. */
export const dayOf = (date: Date | null) =>
  date ? date.toISOString().slice(0, 10) : null;

/** Whether `today` falls between two days, both included. Open ends allowed. */
export function within(
  today: string,
  from: Date | null,
  until: Date | null,
): boolean {
  const start = dayOf(from);
  const end = dayOf(until);
  return (!start || today >= start) && (!end || today <= end);
}

export interface PaymentKeys {
  secret: string | null;
  public: string | null;
  /** Where the secret key came from. */
  source: "settings" | "environment" | null;
  mode: "test" | "live" | null;
}

/**
 * The Lahza keys: the ones saved in Settings, or else LAHZA_PRIVATE_KEY and
 * LAHZA_PUBLIC_KEY from the server's environment.
 */
export function paymentKeys(settings: OrderSettings): PaymentKeys {
  let secret: string | null = null;
  let source: PaymentKeys["source"] = null;
  if (settings.lahzaSecretKey) {
    try {
      secret = decrypt(settings.lahzaSecretKey, "lahza");
      source = "settings";
    } catch {
      // AUTH_SECRET changed since the key was saved. Treated as no key: the
      // owner sees it missing in Settings and saves it again.
      console.error("The saved Lahza key cannot be read: save it again.");
    }
  } else {
    const env = process.env.LAHZA_PRIVATE_KEY?.trim();
    if (env && SECRET_KEY.test(env)) {
      secret = env;
      source = "environment";
    }
  }
  const envPublic = process.env.LAHZA_PUBLIC_KEY?.trim();
  const publicKey =
    settings.lahzaPublicKey ??
    (envPublic && PUBLIC_KEY.test(envPublic) ? envPublic : null);
  return {
    secret,
    public: publicKey,
    source,
    mode: secret ? keyMode(secret) : null,
  };
}

/** Card payments are on, and there is a key to take them with. */
export const cardReady = (settings: OrderSettings) =>
  settings.cardEnabled && paymentKeys(settings).secret !== null;

/** The pricing rules in force on one day in Hebron. */
export async function pricingRules(
  settings: OrderSettings,
  now = Date.now(),
): Promise<PricingRules> {
  const today = shopDay(now);
  const productsOn =
    settings.productDiscountsEnabled &&
    within(today, settings.productDiscountsFrom, settings.productDiscountsUntil);
  const discounts = productsOn
    ? await prisma.productDiscount.findMany({
        select: { menuItemId: true, percent: true },
      })
    : [];

  const orderOn =
    settings.orderDiscountEnabled &&
    Number(settings.orderDiscountValue) > 0 &&
    within(today, settings.orderDiscountFrom, settings.orderDiscountUntil);

  return {
    productPercents: Object.fromEntries(
      discounts
        .filter((d) => d.percent > 0)
        .map((d) => [String(d.menuItemId), d.percent]),
    ),
    orderDiscount: orderOn
      ? {
          kind: settings.orderDiscountKind,
          value:
            settings.orderDiscountKind === "percent"
              ? Number(settings.orderDiscountValue)
              : toAgorot(settings.orderDiscountValue),
          minimum:
            settings.orderDiscountMinimum === null
              ? null
              : toAgorot(settings.orderDiscountMinimum),
        }
      : null,
    freeDeliveryOver:
      settings.freeDeliveryOverEnabled && settings.freeDeliveryOver !== null
        ? toAgorot(settings.freeDeliveryOver)
        : null,
    freeDeliveryToday:
      settings.freeDeliveryPeriodEnabled &&
      settings.freeDeliveryFrom !== null &&
      settings.freeDeliveryUntil !== null &&
      within(today, settings.freeDeliveryFrom, settings.freeDeliveryUntil),
  };
}

/** The last day of each offer running today, for "until 31 Dec" on the site. */
export function offerEnds(settings: OrderSettings) {
  return {
    order: dayOf(settings.orderDiscountUntil),
    products: dayOf(settings.productDiscountsUntil),
    freeDelivery: dayOf(settings.freeDeliveryUntil),
  };
}

/**
 * Delivery areas switched on, in the owner's order, with the branch that
 * delivers to each. Whether that branch is open is for `servedAreas`
 * (lib/branches/route.ts) to say.
 */
export async function activeAreas() {
  const rows = await prisma.deliveryArea.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, nameEn: true, nameAr: true, fee: true, branchId: true },
  });
  return rows.map((row) => ({
    id: row.id,
    name: { en: row.nameEn, ar: row.nameAr },
    fee: toAgorot(row.fee),
    branchId: row.branchId,
  }));
}
