import "server-only";
import { orderLinkToken, sha256 } from "@/lib/auth/crypto";
import { requestOrigin } from "@/lib/auth/request";
import { limits, takeAttempt } from "@/lib/auth/throttle";
import { readMenu } from "@/lib/data/menu";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { toAgorot, toShekels } from "@/lib/money";
import { priceOrder, type PricedLine } from "@/lib/pricing";
import {
  optionsLabel,
  parseLineKey,
  pickOptions,
  unitPrice,
} from "@/lib/product-options";
import type { CleanOrderDraft, PlaceResult } from "@/lib/schemas/checkout";
import {
  activeAreas,
  cardReady,
  pricingRules,
  readOrderSettings,
} from "@/lib/orders/rules";
import { canOrderNow, slotAllowed } from "@/lib/orders/schedule";
import { openBranches } from "@/lib/data/branches";
import { pickupBranches, routeOrder, servedAreas } from "@/lib/branches/route";
import {
  beginCardPayment,
  confirmCustomer,
  orderPath,
} from "@/lib/orders/payments";

/** Lahza's smallest charge, and a sanity floor for every order. */
const MIN_CARD_TOTAL = 100;

/** A customer's own percentage, when they have one. */
export async function customerPercent(phone: string): Promise<number> {
  const row = await prisma.customer.findUnique({
    where: { phone },
    select: { discountPercent: true },
  });
  return row?.discountPercent ?? 0;
}

/**
 * The same order sent again — a double tap, or a retry after the connection
 * dropped mid-way. It gets the first order back, and a card order the payment
 * page that is already open for it.
 */
async function resume(
  draft: CleanOrderDraft,
  baseUrl: string,
): Promise<PlaceResult | null> {
  const order = await prisma.order.findUnique({
    where: { idempotencyKey: draft.key },
    select: {
      id: true,
      customerPhone: true,
      locale: true,
      idempotencyKey: true,
      status: true,
    },
  });
  if (!order) return null;
  // Somebody else's key: not theirs to see.
  if (order.customerPhone !== draft.phone) {
    return { ok: false, error: "invalid" };
  }
  let redirect: string | null = null;
  if (order.status === "awaitingPayment") {
    const pay = await beginCardPayment(order.id, baseUrl, { reuse: true });
    if (pay.kind === "redirect") redirect = pay.url;
  }
  return { ok: true, orderId: order.id, path: orderPath(order), redirect };
}

/** Places an order: checked, priced from the database, saved once. */
export async function placeOrder(
  draft: CleanOrderDraft,
  baseUrl: string,
): Promise<PlaceResult> {
  const again = await resume(draft, baseUrl);
  if (again) return again;

  const { ip, userAgent } = await requestOrigin();
  if (!(await takeAttempt(limits.order(draft.phone, ip)))) {
    return { ok: false, error: "throttled" };
  }

  const now = Date.now();
  const [settings, menu, allAreas, percent, branches] = await Promise.all([
    readOrderSettings(),
    readMenu(),
    activeAreas(),
    customerPercent(draft.phone),
    openBranches(),
  ]);
  const areas = servedAreas(allAreas, branches);

  // Every branch closed: nowhere to cook it.
  if (!settings.ordersOpen || branches.length === 0) {
    return { ok: false, error: "paused" };
  }
  if (
    draft.type === "pickup" &&
    (!settings.pickupEnabled || pickupBranches(branches).length === 0)
  ) {
    return { ok: false, error: "pickupOff" };
  }
  if (draft.payment === "cash" && !settings.cashEnabled) {
    return { ok: false, error: "cashOff" };
  }
  if (draft.payment === "card" && !cardReady(settings)) {
    return { ok: false, error: "cardOff" };
  }

  const area =
    draft.type === "delivery"
      ? areas.find((candidate) => candidate.id === draft.areaId)
      : null;
  if (draft.type === "delivery" && !area) {
    return { ok: false, error: "areaGone", field: "areaId" };
  }

  // The kitchen that cooks it: the area's branch, or the customer's pick.
  const branch = routeOrder(branches, {
    type: draft.type,
    areaBranchId: area?.branchId ?? null,
    chosenId: draft.branchId,
    location: draft.type === "delivery" ? draft.location : null,
  });
  if (!branch) return { ok: false, error: "branchGone", field: "branchId" };

  // The time is checked against the hours of the branch that cooks it.
  if (draft.when === "asap") {
    if (!canOrderNow(branch.hours, now)) return { ok: false, error: "closedNow" };
  } else if (!slotAllowed(branch.hours, draft.when, now)) {
    return { ok: false, error: "slotGone", field: "when" };
  }

  // The bag, priced from today's menu.
  const products = new Map(menu.products.map((p) => [p.id, p]));
  const merged = new Map<string, number>();
  for (const { key, qty } of draft.lines) {
    merged.set(key, Math.min((merged.get(key) ?? 0) + qty, 50));
  }
  const lines: (PricedLine & {
    menuItemId: number;
    names: { en: string; ar: string };
    options: { en: string; ar: string };
  })[] = [];
  for (const [key, qty] of merged) {
    const { productId, optionIds } = parseLineKey(key);
    const product = products.get(productId);
    const known = new Set(
      product?.optionGroups?.flatMap((g) => g.options.map((o) => o.id)),
    );
    if (!product || optionIds.some((id) => !known.has(id))) {
      return { ok: false, error: "itemsGone" };
    }
    const options = pickOptions(product, optionIds);
    // One option per question, as the bag makes them (see `resolveLines`).
    if (!optionIds.every((id) => options.some((o) => o.id === id))) {
      return { ok: false, error: "itemsGone" };
    }
    lines.push({
      productId,
      menuItemId: Number(productId),
      unit: toAgorot(unitPrice(product, options)),
      qty,
      names: product.name,
      options: {
        en: optionsLabel(options, "en"),
        ar: optionsLabel(options, "ar"),
      },
    });
  }

  const rules = await pricingRules(settings, now);
  const quote = priceOrder({
    lines,
    rules,
    areaFee: area ? area.fee : null,
    customerPercent: percent,
  });
  if (quote.total !== draft.expectedTotal) {
    return { ok: false, error: "priceChanged", total: quote.total };
  }
  if (quote.total < MIN_CARD_TOTAL) return { ok: false, error: "tooSmall" };

  const card = draft.payment === "card";
  const confirmedAt = card ? null : new Date(now);
  const token = orderLinkToken(draft.key);
  const money = (agorot: number) => new Prisma.Decimal(toShekels(agorot));

  let orderId: number;
  try {
    orderId = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          tokenHash: sha256(token),
          idempotencyKey: draft.key,
          customerName: draft.name,
          customerPhone: draft.phone,
          locale: draft.locale,
          branchId: branch.id,
          type: draft.type,
          status: card ? "awaitingPayment" : "new",
          paymentMethod: draft.payment,
          paymentStatus: card ? "pending" : "unpaid",
          deliveryAreaId: area?.id ?? null,
          areaNameEn: area?.name.en ?? null,
          areaNameAr: area?.name.ar ?? null,
          address: draft.type === "delivery" ? draft.address : null,
          latitude:
            draft.type === "delivery" && draft.location
              ? new Prisma.Decimal(draft.location.lat.toFixed(6))
              : null,
          longitude:
            draft.type === "delivery" && draft.location
              ? new Prisma.Decimal(draft.location.lng.toFixed(6))
              : null,
          locationAccuracy:
            draft.type === "delivery" && draft.location
              ? Math.round(draft.location.accuracy)
              : null,
          scheduledFor: draft.when === "asap" ? null : new Date(draft.when),
          notes: draft.notes || null,
          itemsSubtotal: money(quote.itemsSubtotal),
          productDiscount: money(quote.productDiscount),
          orderDiscount: money(quote.orderDiscount),
          orderDiscountSource: quote.orderDiscountSource,
          deliveryFee: money(quote.deliveryFee ?? 0),
          deliveryFeeWaived:
            quote.deliveryWaived === null ? null : money(quote.deliveryWaived),
          freeDeliveryReason: quote.freeDeliveryReason,
          total: money(quote.total),
          ip,
          userAgent,
          confirmedAt,
          items: {
            create: quote.lines.map((line, i) => ({
              menuItemId: lines[i].menuItemId,
              nameEn: lines[i].names.en.slice(0, 80),
              nameAr: lines[i].names.ar.slice(0, 80),
              optionsEn: lines[i].options.en.slice(0, 255),
              optionsAr: lines[i].options.ar.slice(0, 255),
              unitPrice: money(line.unit),
              discountPercent: line.percent,
              finalUnitPrice: money(line.finalUnit),
              qty: line.qty,
              lineTotal: money(line.total),
            })),
          },
          events: { create: { kind: "placed" } },
        },
        select: { id: true },
      });
      // Cash orders are confirmed now; card orders once they are paid.
      if (!card) {
        const customerId = await confirmCustomer(tx, {
          customerPhone: draft.phone,
          customerName: draft.name,
        });
        await tx.order.update({
          where: { id: order.id },
          data: { customerId },
        });
      }
      return order.id;
    });
  } catch (error) {
    // The same order, sent twice at the same moment: the first one won.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return (await resume(draft, baseUrl)) ?? { ok: false, error: "server" };
    }
    throw error;
  }

  const path = orderPath({ locale: draft.locale, idempotencyKey: draft.key });
  if (!card) return { ok: true, orderId, path, redirect: null };

  // The order is safe either way; if the payment page does not open, the
  // order's page offers to try again or to pay cash on delivery instead.
  const pay = await beginCardPayment(orderId, baseUrl, { reuse: false });
  return {
    ok: true,
    orderId,
    path,
    redirect: pay.kind === "redirect" ? pay.url : null,
  };
}
