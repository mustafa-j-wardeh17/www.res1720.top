import "server-only";
import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/auth/session";
import { toAgorot } from "@/lib/money";
import { shopDay, shopTime } from "@/lib/orders/schedule";
import type { LatLng } from "@/lib/branches/geo";
import { hot } from "@/lib/hot-cache";
import type { Bilingual, OpeningHours } from "@/lib/types";
import type { WeekDay } from "@/lib/generated/prisma/enums";

/**
 * The branches, as the storefront and the console read them.
 */

/** What the checkout knows about a branch it can send an order to. */
export interface OpenBranch {
  id: number;
  name: Bilingual;
  address: Bilingual;
  /** As printed; null = the shop's own number. */
  phone: string | null;
  whatsapp: string | null;
  location: LatLng | null;
  delivery: boolean;
  pickup: boolean;
  hours: OpeningHours;
}

const location = (lat: unknown, lng: unknown): LatLng | null =>
  lat !== null && lng !== null ? { lat: Number(lat), lng: Number(lng) } : null;

/**
 * Branches taking orders now, in the owner's order. Read fresh: the checkout
 * and placing an order must see a branch closed the moment it is.
 */
export async function openBranches(): Promise<OpenBranch[]> {
  const rows = await prisma.branch.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: { en: row.nameEn, ar: row.nameAr },
    address: { en: row.addressEn, ar: row.addressAr },
    phone: row.phone,
    whatsapp: row.whatsapp,
    location: location(row.latitude, row.longitude),
    delivery: row.deliveryEnabled,
    pickup: row.pickupEnabled,
    hours: {
      dayStart: row.dayStart,
      dayEnd: row.dayEnd,
      opensAt: row.opensAt,
      closesAt: row.closesAt,
    },
  }));
}

/**
 * The same, held for a few seconds (lib/hot-cache.ts), for the pages that
 * list the branches to everyone: About and Contact.
 */
export const openBranchesHot = () => hot("branches", 5_000, openBranches);

/** Every branch's name, open or closed, for the console's lists and filters. */
export interface BranchName {
  id: number;
  name: Bilingual;
  active: boolean;
}

export async function branchNames(): Promise<BranchName[]> {
  const rows = await prisma.branch.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, nameEn: true, nameAr: true, active: true },
  });
  return rows.map((row) => ({
    id: row.id,
    name: { en: row.nameEn, ar: row.nameAr },
    active: row.active,
  }));
}

/** One branch on the Branches page: its details and how its day is going. */
export interface BranchView {
  id: number;
  slug: string;
  nameEn: string;
  nameAr: string;
  addressEn: string;
  addressAr: string;
  phone: string;
  whatsapp: string;
  latitude: number | null;
  longitude: number | null;
  active: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  dayStart: WeekDay;
  dayEnd: WeekDay;
  opensAt: string;
  closesAt: string;
  stats: {
    /** Confirmed, not cancelled, placed today. */
    ordersToday: number;
    /** Agorot. */
    revenueToday: number;
    /** Waiting to be accepted. */
    waiting: number;
    /** Accepted and not finished. */
    inProgress: number;
    /** Ever, any status: a branch with orders is closed, never deleted. */
    ordersEver: number;
    areas: number;
    staff: number;
  };
}

export async function getBranchesView(): Promise<BranchView[]> {
  await requireOwner();
  const start = new Date(shopTime(shopDay(Date.now()), "00:00"));
  const [rows, today, open] = await Promise.all([
    prisma.branch.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        _count: { select: { orders: true, areas: true, staff: true } },
      },
    }),
    prisma.order.groupBy({
      by: ["branchId"],
      where: {
        createdAt: { gte: start },
        status: { notIn: ["awaitingPayment", "cancelled"] },
      },
      _count: { _all: true },
      _sum: { total: true },
    }),
    prisma.order.groupBy({
      by: ["branchId", "status"],
      where: { status: { in: ["new", "preparing", "outForDelivery", "ready"] } },
      _count: { _all: true },
    }),
  ]);

  return rows.map((row) => {
    const day = today.find((g) => g.branchId === row.id);
    const count = (statuses: string[]) =>
      open
        .filter((g) => g.branchId === row.id && statuses.includes(g.status))
        .reduce((sum, g) => sum + g._count._all, 0);
    return {
      id: row.id,
      slug: row.slug,
      nameEn: row.nameEn,
      nameAr: row.nameAr,
      addressEn: row.addressEn,
      addressAr: row.addressAr,
      phone: row.phone ?? "",
      whatsapp: row.whatsapp ?? "",
      latitude: row.latitude === null ? null : Number(row.latitude),
      longitude: row.longitude === null ? null : Number(row.longitude),
      active: row.active,
      deliveryEnabled: row.deliveryEnabled,
      pickupEnabled: row.pickupEnabled,
      dayStart: row.dayStart,
      dayEnd: row.dayEnd,
      opensAt: row.opensAt,
      closesAt: row.closesAt,
      stats: {
        ordersToday: day?._count._all ?? 0,
        revenueToday: toAgorot(day?._sum.total ?? 0),
        waiting: count(["new"]),
        inProgress: count(["preparing", "outForDelivery", "ready"]),
        ordersEver: row._count.orders,
        areas: row._count.areas,
        staff: row._count.staff,
      },
    };
  });
}
