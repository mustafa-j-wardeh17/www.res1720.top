import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const SUBSCRIBERS_PER_PAGE = 25;

export interface SubscriberFilters {
  q: string;
  status: "all" | "active" | "unsubscribed";
  page: number;
}

export async function getSubscribersPage(filters: SubscriberFilters) {
  const where: Prisma.SubscriberWhereInput = {
    ...(filters.q && { email: { contains: filters.q.toLowerCase() } }),
    ...(filters.status !== "all" && { status: filters.status }),
  };
  const [rows, total, active, unsubscribed, campaigns, lastWeek] = await Promise.all([
    prisma.subscriber.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (filters.page - 1) * SUBSCRIBERS_PER_PAGE,
      take: SUBSCRIBERS_PER_PAGE,
      select: { id: true, email: true, locale: true, status: true, createdAt: true, unsubscribedAt: true },
    }),
    prisma.subscriber.count({ where }),
    prisma.subscriber.count({ where: { status: "active" } }),
    prisma.subscriber.count({ where: { status: "unsubscribed" } }),
    prisma.mailCampaign.findMany({
      orderBy: { id: "desc" },
      take: 15,
      select: {
        id: true,
        kind: true,
        subjectEn: true,
        subjectAr: true,
        status: true,
        recipients: true,
        sent: true,
        failed: true,
        createdAt: true,
        finishedAt: true,
      },
    }),
    prisma.subscriber.count({
      where: { status: "active", createdAt: { gt: new Date(Date.now() - 7 * 24 * 3600_000) } },
    }),
  ]);
  return {
    rows: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      unsubscribedAt: row.unsubscribedAt?.toISOString() ?? null,
    })),
    total,
    pages: Math.max(1, Math.ceil(total / SUBSCRIBERS_PER_PAGE)),
    stats: { active, unsubscribed, lastWeek },
    campaigns: campaigns.map((c) => ({
      ...c,
      createdAt: c.createdAt.toISOString(),
      finishedAt: c.finishedAt?.toISOString() ?? null,
    })),
  };
}

export type SubscribersPage = Awaited<ReturnType<typeof getSubscribersPage>>;
