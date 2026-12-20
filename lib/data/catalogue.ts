import "server-only";
import { BADGE_MENU, WITHOUT_BADGE } from "@/lib/badges";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { BadgeTone, PublishStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import type { CategoryValues, ProductValues } from "@/lib/schemas/catalogue";
import type { Bilingual } from "@/lib/types";

/**
 * Categories and products for the console: drafts included, never cached. The
 * pages check permission before they call any of these.
 */

const sorted = [{ sortOrder: "asc" as const }, { id: "asc" as const }];

/* ── Categories ──────────────────────────────────────────────────────────── */

/** All of them: a menu has a dozen, so the table filters in the browser. */
export async function getCategoryRows() {
  const rows = await prisma.menuCategory.findMany({
    orderBy: sorted,
    include: { _count: { select: { items: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: { en: row.nameEn, ar: row.nameAr },
    image: row.image,
    status: row.status,
    sortOrder: row.sortOrder,
    items: row._count.items,
  }));
}
export type CategoryRow = Awaited<ReturnType<typeof getCategoryRows>>[number];

export interface CategoryRecord {
  id: number;
  createdAt: string;
  updatedAt: string;
  /** Exactly what the form starts from. */
  values: CategoryValues;
}

export async function getCategoryRecord(
  slug: string,
): Promise<CategoryRecord | null> {
  const row = await prisma.menuCategory.findUnique({ where: { slug } });
  return (
    row && {
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      values: {
        nameEn: row.nameEn,
        nameAr: row.nameAr,
        slug: row.slug,
        descEn: row.descriptionEn ?? "",
        descAr: row.descriptionAr ?? "",
        status: row.status,
        order: String(row.sortOrder),
        image: row.image ? { src: row.image, upload: null } : null,
      },
    }
  );
}

/** Where a new category goes unless told otherwise: last. */
export async function nextCategoryOrder(): Promise<number> {
  const { _max } = await prisma.menuCategory.aggregate({
    _max: { sortOrder: true },
  });
  return (_max.sortOrder ?? 0) + 1;
}

/** For the pickers on the product pages. */
export async function getCategoryChoices() {
  const rows = await prisma.menuCategory.findMany({
    orderBy: sorted,
    select: { id: true, slug: true, nameEn: true, nameAr: true, status: true },
  });
  return rows.map(({ id, slug, nameEn, nameAr, status }) => ({
    id,
    slug,
    status,
    name: { en: nameEn, ar: nameAr },
  }));
}
export type CategoryChoice = Awaited<
  ReturnType<typeof getCategoryChoices>
>[number];

/* ── Products ────────────────────────────────────────────────────────────── */

const PER_PAGE = 10;

export interface ProductFilters {
  q: string;
  /** A category's slug, or "" for all. */
  category: string;
  /** A badge's slug, `WITHOUT_BADGE` for products without one, or "" for all. */
  badge: string;
  status: PublishStatus | "all";
  page: number;
}

export interface ProductRow {
  id: number;
  slug: string;
  name: Bilingual;
  category: Bilingual;
  price: number;
  badge: { name: Bilingual; tone: BadgeTone } | null;
  status: PublishStatus;
  /** The default photo. */
  image: string | null;
  photos: number;
}

export interface ProductPage {
  rows: ProductRow[];
  /** How many match, over all pages. */
  total: number;
  page: number;
  pages: number;
  /** Per status, whatever the status filter says. */
  counts: Record<PublishStatus, number>;
}

/**
 * One page of products, searched and filtered by the database, so the table
 * costs the same with thirty products as with three thousand.
 */
export async function getProductPage({
  q,
  category,
  badge,
  status,
  page,
}: ProductFilters): Promise<ProductPage> {
  // MySQL matches without regard to case, in both alphabets.
  const matching: Prisma.MenuItemWhereInput = {
    ...(category && { category: { slug: category } }),
    ...(badge === WITHOUT_BADGE
      ? { badgeId: null }
      : badge && { badge: { slug: badge } }),
    ...(q && {
      OR: [
        { nameEn: { contains: q } },
        { nameAr: { contains: q } },
        { slug: { contains: q } },
      ],
    }),
  };

  const groups = await prisma.menuItem.groupBy({
    by: ["status"],
    where: matching,
    _count: true,
  });
  const count = (key: PublishStatus) =>
    groups.find((group) => group.status === key)?._count ?? 0;
  const counts = { live: count("live"), draft: count("draft") };

  const total = status === "all" ? counts.live + counts.draft : counts[status];
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  // Deleting the last product of the last page lands on the one before it.
  const current = Math.min(page, pages);

  const rows = await prisma.menuItem.findMany({
    where: { ...matching, ...(status !== "all" && { status }) },
    orderBy: { id: "desc" },
    skip: (current - 1) * PER_PAGE,
    take: PER_PAGE,
    select: {
      id: true,
      slug: true,
      nameEn: true,
      nameAr: true,
      price: true,
      status: true,
      badge: { select: { nameEn: true, nameAr: true, tone: true } },
      category: { select: { nameEn: true, nameAr: true } },
      images: { where: { isDefault: true }, select: { path: true }, take: 1 },
      _count: { select: { images: true } },
    },
  });

  return {
    total,
    page: current,
    pages,
    counts,
    rows: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { en: row.nameEn, ar: row.nameAr },
      category: { en: row.category.nameEn, ar: row.category.nameAr },
      price: Number(row.price),
      badge: row.badge && {
        name: { en: row.badge.nameEn, ar: row.badge.nameAr },
        tone: row.badge.tone,
      },
      status: row.status,
      image: row.images[0]?.path ?? null,
      photos: row._count.images,
    })),
  };
}

export interface ProductRecord {
  id: number;
  values: ProductValues;
}

export async function getProductRecord(
  slug: string,
): Promise<ProductRecord | null> {
  const row = await prisma.menuItem.findUnique({
    where: { slug },
    include: {
      images: { orderBy: sorted },
      optionGroups: {
        orderBy: sorted,
        include: { options: { orderBy: sorted } },
      },
    },
  });
  return (
    row && {
      id: row.id,
      values: {
        nameEn: row.nameEn,
        nameAr: row.nameAr,
        slug: row.slug,
        descEn: row.descriptionEn ?? "",
        descAr: row.descriptionAr ?? "",
        category: String(row.categoryId),
        price: String(Number(row.price)),
        badge: row.badgeId ? String(row.badgeId) : "",
        status: row.status,
        images: row.images.map(({ path, isDefault }) => ({
          src: path,
          upload: null,
          isDefault,
        })),
        optionGroups: row.optionGroups.map((group) => ({
          id: group.id,
          nameEn: group.nameEn,
          nameAr: group.nameAr,
          options: group.options.map((option) => ({
            id: option.id,
            nameEn: option.nameEn,
            nameAr: option.nameAr,
            priceDelta: String(Number(option.priceDelta)),
            isDefault: option.isDefault,
          })),
        })),
      },
    }
  );
}

/* ── Badges ──────────────────────────────────────────────────────────────── */

const withCount = { _count: { select: { items: true } } } as const;

const pair = (en: string | null, ar: string | null) => ({
  en: en ?? "",
  ar: ar ?? "",
});

/** A badge as the manager lists it. The save actions answer with one too. */
export function badgeChoice(
  row: Prisma.ProductBadgeGetPayload<{ include: typeof withCount }>,
) {
  return {
    id: row.id,
    slug: row.slug,
    name: { en: row.nameEn, ar: row.nameAr },
    tone: row.tone,
    /** It has a section on the home page. */
    featured: row.featured,
    /** How many products wear it, drafts included. */
    products: row._count.items,
    /** That section, as the form edits it. */
    section: {
      eyebrow: pair(row.eyebrowEn, row.eyebrowAr),
      title: pair(row.titleEn, row.titleAr),
      subtitle: pair(row.subtitleEn, row.subtitleAr),
      linkLabel: pair(row.linkLabelEn, row.linkLabelAr),
      linkHref: row.linkHref ?? BADGE_MENU,
    },
  };
}
export type BadgeChoice = ReturnType<typeof badgeChoice>;
export const BADGE_COUNT = withCount;

/** All of them, in their order: a menu has a handful. */
export async function getBadgeChoices(): Promise<BadgeChoice[]> {
  const rows = await prisma.productBadge.findMany({
    orderBy: sorted,
    include: withCount,
  });
  return rows.map(badgeChoice);
}

/* ── Front page ──────────────────────────────────────────────────────────── */

/** What the dashboard says about the menu. */
export async function getMenuSummary() {
  const where = { status: "draft" as const };
  const [live, draft, drafts] = await Promise.all([
    prisma.menuItem.count({ where: { status: "live" } }),
    prisma.menuItem.count({ where }),
    prisma.menuItem.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 4,
      select: { id: true, slug: true, nameEn: true, nameAr: true },
    }),
  ]);
  return {
    live,
    draft,
    drafts: drafts.map(({ id, slug, nameEn, nameAr }) => ({
      id,
      slug,
      name: { en: nameEn, ar: nameAr },
    })),
  };
}
export type MenuSummary = Awaited<ReturnType<typeof getMenuSummary>>;
