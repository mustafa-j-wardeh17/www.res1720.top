import { roundCoins } from "@/lib/money";

/**
 * What an order costs, and why. One function for the checkout page and the
 * server: the page shows the customer exactly the sum the server is going to
 * charge, and the server recalculates it from the database before it does.
 *
 * All amounts are agorot (lib/money.ts).
 *
 *   1. Each product on sale loses its own percentage.
 *   2. Then one order discount: the shop's, or the customer's own, whichever is
 *      bigger. They never add up.
 *   3. Then delivery, free from a set amount (after the discounts) or during a
 *      set period.
 */

/** The shop's rules as they stand at one moment; built by lib/orders/rules.ts. */
export interface PricingRules {
  /** Product id → percent off, only while product discounts are running. */
  productPercents: Record<string, number>;
  orderDiscount: {
    kind: "percent" | "amount";
    /** Percent, or agorot. */
    value: number;
    /** Agorot. Null = any order. */
    minimum: number | null;
  } | null;
  /** Agorot. Null = never free by amount. */
  freeDeliveryOver: number | null;
  /** Free delivery for everyone today. */
  freeDeliveryToday: boolean;
}

export interface PricedLine {
  productId: string;
  /** One, with its options, before any discount. */
  unit: number;
  qty: number;
}

export interface QuoteLine extends PricedLine {
  percent: number;
  finalUnit: number;
  total: number;
}

export interface Quote {
  lines: QuoteLine[];
  /** Before any discount. */
  itemsSubtotal: number;
  productDiscount: number;
  orderDiscount: number;
  orderDiscountSource: "campaign" | "customer" | null;
  /** The items after every discount. */
  itemsTotal: number;
  /** Null for pickup. */
  deliveryFee: number | null;
  /** What delivery would have cost when it was made free. */
  deliveryWaived: number | null;
  freeDeliveryReason: "threshold" | "period" | null;
  total: number;
  /** How much more food makes delivery free; null when that cannot happen. */
  toFreeDelivery: number | null;
}

const percentOf = (amount: number, percent: number) =>
  roundCoins((amount * percent) / 100);

export function priceOrder({
  lines,
  rules,
  /** The delivery area's fee; null for pickup. */
  areaFee,
  customerPercent = 0,
}: {
  lines: PricedLine[];
  rules: PricingRules;
  areaFee: number | null;
  customerPercent?: number;
}): Quote {
  const priced = lines.map((line): QuoteLine => {
    const percent = rules.productPercents[line.productId] ?? 0;
    const finalUnit = line.unit - percentOf(line.unit, percent);
    return { ...line, percent, finalUnit, total: finalUnit * line.qty };
  });

  const itemsSubtotal = priced.reduce((sum, l) => sum + l.unit * l.qty, 0);
  const afterProducts = priced.reduce((sum, l) => sum + l.total, 0);
  const productDiscount = itemsSubtotal - afterProducts;

  let campaign = 0;
  const offer = rules.orderDiscount;
  if (offer && afterProducts > 0 && afterProducts >= (offer.minimum ?? 0)) {
    campaign =
      offer.kind === "percent"
        ? percentOf(afterProducts, offer.value)
        : Math.min(offer.value, afterProducts);
  }
  const personal =
    customerPercent > 0 ? percentOf(afterProducts, customerPercent) : 0;
  const orderDiscount = Math.min(Math.max(campaign, personal), afterProducts);
  const orderDiscountSource =
    orderDiscount === 0 ? null : campaign >= personal ? "campaign" : "customer";
  const itemsTotal = afterProducts - orderDiscount;

  let deliveryFee: number | null = null;
  let deliveryWaived: number | null = null;
  let freeDeliveryReason: Quote["freeDeliveryReason"] = null;
  let toFreeDelivery: number | null = null;
  if (areaFee !== null) {
    deliveryFee = areaFee;
    if (areaFee > 0 && rules.freeDeliveryToday) freeDeliveryReason = "period";
    else if (
      areaFee > 0 &&
      rules.freeDeliveryOver !== null &&
      itemsTotal >= rules.freeDeliveryOver
    )
      freeDeliveryReason = "threshold";
    else if (areaFee > 0 && rules.freeDeliveryOver !== null)
      toFreeDelivery = rules.freeDeliveryOver - itemsTotal;

    if (freeDeliveryReason) {
      deliveryWaived = areaFee;
      deliveryFee = 0;
    }
  }

  return {
    lines: priced,
    itemsSubtotal,
    productDiscount,
    orderDiscount,
    orderDiscountSource,
    itemsTotal,
    deliveryFee,
    deliveryWaived,
    freeDeliveryReason,
    total: itemsTotal + (deliveryFee ?? 0),
    toFreeDelivery,
  };
}

/** The price a product card shows while it is on sale. */
export const salePrice = (unit: number, percent: number) =>
  unit - percentOf(unit, percent);
