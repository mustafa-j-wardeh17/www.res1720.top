import "server-only";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import type {
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/generated/prisma/enums";
import { toAgorot } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";
import { addDays, shopDay, shopTime } from "@/lib/orders/schedule";
import { ORDER_STATUSES } from "@/lib/orders/status";
import { toLatinDigits } from "@/lib/utils";
import type { BranchScope } from "@/lib/branches/scope";
import { orderScopeSql, orderScopeWhere } from "@/lib/branches/where";
import type { Bilingual } from "@/lib/types";

/**
 * Orders and customers as the console reads them. Money leaves here in agorot.
 *
 * Every reader takes the person's branch scope (lib/branches/scope.ts): staff
 * see only the orders of their branches, and the customers who ordered there.
 */

const PAGE_SIZE = 25;

/** Orders that count: confirmed, and not cancelled. */
const COUNTED: Prisma.OrderWhereInput = {
  status: { notIn: ["awaitingPayment", "cancelled"] },
};

// ── Orders ───────────────────────────────────────────────────────────────────

export type OrderTab = "all" | "active" | OrderStatus;

export interface OrderFilters {
  tab: OrderTab;
  q: string;
  pay: "all" | PaymentMethod;
  type: "all" | OrderType;
  /** `2026-12-15`, shop days, both included. */
  from: string;
  to: string;
  /** One branch, or null for every branch the person may see. */
  branch: number | null;
  page: number;
}

export interface OrderRow {
  id: number;
  createdAt: string;
  scheduledFor: string | null;
  name: string;
  phone: string;
  type: OrderType;
  /** The kitchen that cooks it; null for orders from before branches. */
  branch: { id: number; name: Bilingual } | null;
  area: { en: string; ar: string } | null;
  items: number;
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  /** Something a person should look at: a payment that does not add up. */
  flagged: boolean;
}

function searchWhere(q: string): Prisma.OrderWhereInput {
  const text = toLatinDigits(q).trim();
  if (!text) return {};
  const number = text.replace(/^#/, "");
  const phone = normalizePhone(text);
  const digits = text.replace(/\D/g, "");
  return {
    OR: [
      ...(/^\d{1,9}$/.test(number) ? [{ id: Number(number) }] : []),
      ...(phone ? [{ customerPhone: phone }] : []),
      ...(digits.length >= 4 ? [{ customerPhone: { contains: digits } }] : []),
      { customerName: { contains: text } },
    ],
  };
}

function dayRange(from: string, to: string): Prisma.OrderWhereInput {
  const valid = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day);
  if (!valid(from) && !valid(to)) return {};
  return {
    createdAt: {
      ...(valid(from) && { gte: new Date(shopTime(from, "00:00")) }),
      ...(valid(to) && { lt: new Date(shopTime(addDays(to, 1), "00:00")) }),
    },
  };
}

const rowSelect = {
  id: true,
  createdAt: true,
  scheduledFor: true,
  customerName: true,
  customerPhone: true,
  type: true,
  branch: { select: { id: true, nameEn: true, nameAr: true } },
  areaNameEn: true,
  areaNameAr: true,
  total: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  items: { select: { qty: true } },
  events: {
    where: { kind: { in: ["paymentMismatch", "duplicatePayment", "paidAfterCancel"] } },
    select: { id: true },
    take: 1,
  },
} satisfies Prisma.OrderSelect;

type RowData = Prisma.OrderGetPayload<{ select: typeof rowSelect }>;

const toRow = (order: RowData): OrderRow => ({
  id: order.id,
  createdAt: order.createdAt.toISOString(),
  scheduledFor: order.scheduledFor?.toISOString() ?? null,
  name: order.customerName,
  phone: order.customerPhone,
  type: order.type,
  branch: order.branch
    ? {
        id: order.branch.id,
        name: { en: order.branch.nameEn, ar: order.branch.nameAr },
      }
    : null,
  area:
    order.areaNameEn && order.areaNameAr
      ? { en: order.areaNameEn, ar: order.areaNameAr }
      : null,
  items: order.items.reduce((sum, item) => sum + item.qty, 0),
  total: toAgorot(order.total),
  status: order.status,
  paymentMethod: order.paymentMethod,
  paymentStatus: order.paymentStatus,
  flagged: order.events.length > 0,
});

export interface OrderPage {
  rows: OrderRow[];
  /** Per tab, under the other filters. */
  counts: Record<OrderTab, number>;
  total: number;
  page: number;
  pages: number;
}

export async function getOrderPage(
  filters: OrderFilters,
  scope: BranchScope,
): Promise<OrderPage> {
  const base: Prisma.OrderWhereInput = {
    AND: [
      orderScopeWhere(scope, filters.branch),
      searchWhere(filters.q),
      dayRange(filters.from, filters.to),
      filters.pay === "all" ? {} : { paymentMethod: filters.pay },
      filters.type === "all" ? {} : { type: filters.type },
    ],
  };
  const tabWhere = (tab: OrderTab): Prisma.OrderWhereInput =>
    tab === "all"
      ? {}
      : tab === "active"
        ? { status: { in: ["new", "preparing", "outForDelivery", "ready"] } }
        : { status: tab };

  const where = { AND: [base, tabWhere(filters.tab)] };
  const [grouped, total] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
    prisma.order.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  const rows = await prisma.order.findMany({
    where,
    // The kitchen's queue oldest first; history newest first.
    orderBy:
      filters.tab === "active" || filters.tab === "new"
        ? [{ createdAt: "asc" }]
        : [{ createdAt: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: rowSelect,
  });

  const counts = Object.fromEntries(
    ["all", "active", ...ORDER_STATUSES].map((tab) => [tab, 0]),
  ) as Record<OrderTab, number>;
  for (const group of grouped) {
    counts[group.status] = group._count._all;
    counts.all += group._count._all;
    if (["new", "preparing", "outForDelivery", "ready"].includes(group.status)) {
      counts.active += group._count._all;
    }
  }
  return { rows: rows.map(toRow), counts, total, page, pages };
}

export interface OrderDetail extends OrderRow {
  locale: string;
  address: string | null;
  location: { lat: number; lng: number; accuracy: number | null } | null;
  notes: string | null;
  cancelReason: string | null;
  confirmedAt: string | null;
  paidAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  customerId: number | null;
  /** Earlier confirmed orders from the same phone. */
  history: { orders: number; spent: number; discountPercent: number } | null;
  lines: {
    name: { en: string; ar: string };
    options: { en: string; ar: string };
    qty: number;
    unit: number;
    percent: number;
    total: number;
  }[];
  money: {
    subtotal: number;
    productDiscount: number;
    orderDiscount: number;
    orderDiscountSource: string | null;
    deliveryFee: number;
    deliveryWaived: number | null;
    freeDeliveryReason: string | null;
    total: number;
  };
  payments: {
    id: number;
    reference: string;
    amount: number;
    status: string;
    cardBrand: string | null;
    cardLast4: string | null;
    gatewayResponse: string | null;
    createdAt: string;
    paidAt: string | null;
  }[];
  events: {
    id: number;
    kind: string;
    from: OrderStatus | null;
    to: OrderStatus | null;
    note: string | null;
    by: { en: string; ar: string } | null;
    at: string;
  }[];
}

/** Null when it does not exist, or is another branch's. */
export async function getOrderDetail(
  id: number,
  scope: BranchScope,
): Promise<OrderDetail | null> {
  const order = await prisma.order.findFirst({
    where: { id, ...orderScopeWhere(scope) },
    select: {
      ...rowSelect,
      locale: true,
      address: true,
      latitude: true,
      longitude: true,
      locationAccuracy: true,
      notes: true,
      cancelReason: true,
      confirmedAt: true,
      paidAt: true,
      completedAt: true,
      cancelledAt: true,
      customerId: true,
      itemsSubtotal: true,
      productDiscount: true,
      orderDiscount: true,
      orderDiscountSource: true,
      deliveryFee: true,
      deliveryFeeWaived: true,
      freeDeliveryReason: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          qty: true,
          nameEn: true,
          nameAr: true,
          optionsEn: true,
          optionsAr: true,
          unitPrice: true,
          discountPercent: true,
          lineTotal: true,
        },
      },
      payments: { orderBy: { id: "desc" } },
      events: {
        orderBy: { id: "asc" },
        include: { user: { select: { nameEn: true, nameAr: true } } },
      },
      customer: { select: { discountPercent: true } },
    },
  });
  if (!order) return null;

  let history: OrderDetail["history"] = null;
  if (order.customerId) {
    const stats = await prisma.order.aggregate({
      where: {
        customerId: order.customerId,
        ...COUNTED,
        ...orderScopeWhere(scope),
      },
      _count: { _all: true },
      _sum: { total: true },
    });
    history = {
      orders: stats._count._all,
      spent: toAgorot(stats._sum.total ?? 0),
      discountPercent: order.customer?.discountPercent ?? 0,
    };
  }

  return {
    ...toRow({ ...order, events: order.events.filter((e) => ["paymentMismatch", "duplicatePayment", "paidAfterCancel"].includes(e.kind)) }),
    locale: order.locale,
    address: order.address,
    location:
      order.latitude && order.longitude
        ? {
            lat: Number(order.latitude),
            lng: Number(order.longitude),
            accuracy: order.locationAccuracy,
          }
        : null,
    notes: order.notes,
    cancelReason: order.cancelReason,
    confirmedAt: order.confirmedAt?.toISOString() ?? null,
    paidAt: order.paidAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    customerId: order.customerId,
    history,
    lines: order.items.map((item) => ({
      name: { en: item.nameEn, ar: item.nameAr },
      options: { en: item.optionsEn, ar: item.optionsAr },
      qty: item.qty,
      unit: toAgorot(item.unitPrice),
      percent: item.discountPercent,
      total: toAgorot(item.lineTotal),
    })),
    money: {
      subtotal: toAgorot(order.itemsSubtotal),
      productDiscount: toAgorot(order.productDiscount),
      orderDiscount: toAgorot(order.orderDiscount),
      orderDiscountSource: order.orderDiscountSource,
      deliveryFee: toAgorot(order.deliveryFee),
      deliveryWaived:
        order.deliveryFeeWaived === null ? null : toAgorot(order.deliveryFeeWaived),
      freeDeliveryReason: order.freeDeliveryReason,
      total: toAgorot(order.total),
    },
    payments: order.payments.map((p) => ({
      id: p.id,
      reference: p.reference,
      amount: p.amount,
      status: p.status,
      cardBrand: p.cardBrand,
      cardLast4: p.cardLast4,
      gatewayResponse: p.gatewayResponse,
      createdAt: p.createdAt.toISOString(),
      paidAt: p.paidAt?.toISOString() ?? null,
    })),
    events: order.events.map((e) => ({
      id: e.id,
      kind: e.kind,
      from: e.fromStatus,
      to: e.toStatus,
      note: e.note,
      by: e.user ? { en: e.user.nameEn, ar: e.user.nameAr } : null,
      at: e.createdAt.toISOString(),
    })),
  };
}

/**
 * For the bell and the badge: what is waiting for someone to accept it, in
 * the person's own branches — a cashier is not called for another branch.
 */
export async function getOrderPulse(scope: BranchScope) {
  const mine = orderScopeWhere(scope);
  const [waiting, latest] = await Promise.all([
    prisma.order.count({ where: { status: "new", ...mine } }),
    prisma.order.findFirst({
      where: { status: { not: "awaitingPayment" }, ...mine },
      orderBy: { confirmedAt: "desc" },
      select: { id: true },
    }),
  ]);
  return { waiting, latest: latest?.id ?? 0 };
}

// ── The dashboard's front page ───────────────────────────────────────────────

export interface OrderStats {
  today: string;
  ordersToday: number;
  revenueToday: number;
  averageTicket: number;
  /** Today against the same day last week, in percent; null without one. */
  ordersDelta: number | null;
  revenueDelta: number | null;
  /** Confirmed orders and revenue for each of the last 7 days, oldest first. */
  week: { day: string; orders: number; revenue: number }[];
  waiting: number;
  recent: OrderRow[];
  /** Today, per branch the person may see, for the side-by-side table. */
  branches: {
    id: number;
    name: Bilingual;
    active: boolean;
    orders: number;
    revenue: number;
    waiting: number;
    inProgress: number;
  }[];
}

/**
 * The front page's numbers, for the branches the person may see — or for the
 * one branch they picked at the top of the page.
 */
export async function getOrderStats(
  scope: BranchScope,
  branch: number | null = null,
): Promise<OrderStats> {
  const now = Date.now();
  const today = shopDay(now);
  const days = Array.from({ length: 8 }, (_, i) => addDays(today, i - 7));
  const start = new Date(shopTime(days[0], "00:00"));
  const todayStart = new Date(shopTime(today, "00:00"));
  const mine = orderScopeWhere(scope, branch);
  // The per-branch table always shows all of the person's branches.
  const all = orderScopeWhere(scope);

  const [rows, waiting, recent, average, branchRows, todayByBranch, openByBranch] =
    await Promise.all([
      prisma.order.findMany({
        where: { ...COUNTED, ...mine, createdAt: { gte: start } },
        select: { createdAt: true, total: true },
      }),
      prisma.order.count({ where: { status: "new", ...mine } }),
      prisma.order.findMany({
        where: { status: { not: "awaitingPayment" }, ...mine },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: rowSelect,
      }),
      prisma.order.aggregate({
        where: {
          ...COUNTED,
          ...mine,
          createdAt: { gte: new Date(shopTime(addDays(today, -29), "00:00")) },
        },
        _avg: { total: true },
      }),
      prisma.branch.findMany({
        where: scope.all ? {} : { id: { in: scope.ids } },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: { id: true, nameEn: true, nameAr: true, active: true },
      }),
      prisma.order.groupBy({
        by: ["branchId"],
        where: { ...COUNTED, ...all, createdAt: { gte: todayStart } },
        _count: { _all: true },
        _sum: { total: true },
      }),
      prisma.order.groupBy({
        by: ["branchId", "status"],
        where: {
          ...all,
          status: { in: ["new", "preparing", "outForDelivery", "ready"] },
        },
        _count: { _all: true },
      }),
    ]);

  const byDay = new Map(days.map((day) => [day, { orders: 0, revenue: 0 }]));
  for (const row of rows) {
    const bucket = byDay.get(shopDay(row.createdAt));
    if (!bucket) continue;
    bucket.orders += 1;
    bucket.revenue += toAgorot(row.total);
  }
  const at = (day: string) => byDay.get(day) ?? { orders: 0, revenue: 0 };
  const delta = (now: number, then: number) =>
    then === 0 ? null : Math.round(((now - then) / then) * 100);

  return {
    today,
    ordersToday: at(today).orders,
    revenueToday: at(today).revenue,
    averageTicket: toAgorot(average._avg.total ?? 0),
    ordersDelta: delta(at(today).orders, at(days[0]).orders),
    revenueDelta: delta(at(today).revenue, at(days[0]).revenue),
    week: days.slice(1).map((day) => ({ day, ...at(day) })),
    waiting,
    recent: recent.map(toRow),
    branches: branchRows.map((b) => {
      const day = todayByBranch.find((g) => g.branchId === b.id);
      const open = (statuses: string[]) =>
        openByBranch
          .filter((g) => g.branchId === b.id && statuses.includes(g.status))
          .reduce((sum, g) => sum + g._count._all, 0);
      return {
        id: b.id,
        name: { en: b.nameEn, ar: b.nameAr },
        active: b.active,
        orders: day?._count._all ?? 0,
        revenue: toAgorot(day?._sum.total ?? 0),
        waiting: open(["new"]),
        inProgress: open(["preparing", "outForDelivery", "ready"]),
      };
    }),
  };
}

// ── Customers ────────────────────────────────────────────────────────────────

export interface CustomerFilters {
  q: string;
  sort: "recent" | "orders" | "spent" | "new";
  page: number;
}

export interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  orders: number;
  spent: number;
  discountPercent: number;
  lastOrderAt: string | null;
  createdAt: string;
}

export async function getCustomerPage(
  filters: CustomerFilters,
  scope: BranchScope,
) {
  const text = toLatinDigits(filters.q).trim();
  const phone = normalizePhone(text);
  const digits = text.replace(/\D/g, "");
  const conditions: Prisma.Sql[] = [];
  // Staff of some branches: the customers who ordered there, and only those
  // orders counted.
  const inScope = orderScopeSql(Prisma.sql, Prisma.join, scope);
  if (inScope) {
    conditions.push(
      Prisma.sql`EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND ${inScope})`,
    );
  }
  if (text) {
    const parts = [Prisma.sql`c.name LIKE ${`%${text}%`}`];
    if (phone) parts.push(Prisma.sql`c.phone = ${phone}`);
    if (digits.length >= 3) parts.push(Prisma.sql`c.phone LIKE ${`%${digits}%`}`);
    conditions.push(Prisma.sql`(${Prisma.join(parts, " OR ")})`);
  }
  const where = conditions.length
    ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`
    : Prisma.empty;
  const order = {
    recent: Prisma.sql`c.last_order_at DESC, c.id DESC`,
    orders: Prisma.sql`orders DESC, c.id DESC`,
    spent: Prisma.sql`spent DESC, c.id DESC`,
    new: Prisma.sql`c.created_at DESC, c.id DESC`,
  }[filters.sort];

  const [{ total }] = await prisma.$queryRaw<{ total: bigint }[]>`
    SELECT COUNT(*) AS total FROM customers c ${where}`;
  const count = Number(total);
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(filters.page, pages);

  const rows = await prisma.$queryRaw<
    {
      id: number;
      name: string;
      phone: string;
      discount_percent: number;
      last_order_at: Date | null;
      created_at: Date;
      orders: bigint;
      spent: Prisma.Decimal | null;
    }[]
  >`
    SELECT c.id, c.name, c.phone, c.discount_percent, c.last_order_at, c.created_at,
      COUNT(o.id) AS orders, COALESCE(SUM(o.total), 0) AS spent
    FROM customers c
    LEFT JOIN orders o ON o.customer_id = c.id
      AND o.status NOT IN ('awaiting_payment', 'cancelled')
      ${inScope ? Prisma.sql`AND ${inScope}` : Prisma.empty}
    ${where}
    GROUP BY c.id
    ORDER BY ${order}
    LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`;

  return {
    rows: rows.map(
      (row): CustomerRow => ({
        id: Number(row.id),
        name: row.name,
        phone: row.phone,
        orders: Number(row.orders),
        spent: toAgorot(row.spent ?? 0),
        discountPercent: Number(row.discount_percent),
        lastOrderAt: row.last_order_at?.toISOString() ?? null,
        createdAt: row.created_at.toISOString(),
      }),
    ),
    total: count,
    page,
    pages,
  };
}

export interface CustomerDetail extends CustomerRow {
  notes: string | null;
  firstOrderAt: string | null;
  averageTicket: number;
  cancelled: number;
  /** The areas they order to, most used first. */
  areas: { en: string; ar: string; orders: number }[];
  orders_: OrderRow[];
}

/** Null when it does not exist, or never ordered from the person's branches. */
export async function getCustomerDetail(
  id: number,
  scope: BranchScope,
): Promise<CustomerDetail | null> {
  const mine = orderScopeWhere(scope);
  const customer = await prisma.customer.findFirst({
    where: { id, ...(!scope.all && { orders: { some: mine } }) },
  });
  if (!customer) return null;
  const [stats, cancelled, first, orders, areas] = await Promise.all([
    prisma.order.aggregate({
      where: { customerId: id, ...COUNTED, ...mine },
      _count: { _all: true },
      _sum: { total: true },
      _avg: { total: true },
    }),
    prisma.order.count({
      where: { customerId: id, status: "cancelled", ...mine },
    }),
    prisma.order.findFirst({
      where: { customerId: id, ...mine },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    // Every order from this phone, also those placed before the customer
    // existed (an unpaid card order) — the phone is the customer.
    prisma.order.findMany({
      where: {
        OR: [{ customerId: id }, { customerPhone: customer.phone }],
        ...mine,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: rowSelect,
    }),
    prisma.order.groupBy({
      by: ["areaNameEn", "areaNameAr"],
      where: { customerId: id, type: "delivery", ...COUNTED, ...mine },
      _count: { _all: true },
      orderBy: { _count: { id: "desc" } },
      take: 5,
    }),
  ]);
  return {
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    orders: stats._count._all,
    spent: toAgorot(stats._sum.total ?? 0),
    discountPercent: customer.discountPercent,
    lastOrderAt: customer.lastOrderAt?.toISOString() ?? null,
    createdAt: customer.createdAt.toISOString(),
    notes: customer.notes,
    firstOrderAt: first?.createdAt.toISOString() ?? null,
    averageTicket: toAgorot(stats._avg.total ?? 0),
    cancelled,
    areas: areas
      .filter((a) => a.areaNameEn && a.areaNameAr)
      .map((a) => ({ en: a.areaNameEn!, ar: a.areaNameAr!, orders: a._count._all })),
    orders_: orders.map(toRow),
  };
}
