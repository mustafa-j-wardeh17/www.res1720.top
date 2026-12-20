import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { BADGE_MENU, badgeMenuPath, SHELF_MAX } from "@/lib/badges";
import type { BadgeTone } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import type { Menu, Product } from "@/lib/types";
import { getShop, ownContactLink } from "./shop";
import { hot } from "@/lib/hot-cache";

/**
 * The menu as customers see it: live products in live categories. The console
 * reads the same tables through `catalogue.ts`, drafts included.
 */

const sorted = [{ sortOrder: "asc" as const }, { id: "asc" as const }];

/** Straight from the database: what an order is priced against. */
export async function readMenu(): Promise<Menu> {
  const rows = await prisma.menuCategory.findMany({
    where: { status: "live", items: { some: { status: "live" } } },
    orderBy: sorted,
    select: {
      slug: true,
      nameEn: true,
      nameAr: true,
      descriptionEn: true,
      descriptionAr: true,
      image: true,
      items: {
        where: { status: "live" },
        orderBy: { id: "asc" },
        include: {
          badge: true,
          images: { orderBy: [{ isDefault: "desc" }, ...sorted] },
          optionGroups: {
            // A question without answers cannot be asked.
            where: { options: { some: {} } },
            orderBy: sorted,
            include: { options: { orderBy: sorted } },
          },
        },
      },
    },
  });

  return {
    categories: rows.map((row) => ({
      slug: row.slug,
      name: { en: row.nameEn, ar: row.nameAr },
      desc: { en: row.descriptionEn ?? "", ar: row.descriptionAr ?? "" },
      img: row.image ?? "",
    })),
    products: rows.flatMap((row) =>
      row.items.map((item): Product => ({
        id: String(item.id),
        cat: row.slug,
        images: item.images.map((image) => image.path),
        price: Number(item.price),
        badge: item.badge && {
          slug: item.badge.slug,
          name: { en: item.badge.nameEn, ar: item.badge.nameAr },
          tone: item.badge.tone,
          rank: item.badge.sortOrder,
        },
        name: { en: item.nameEn, ar: item.nameAr },
        desc: { en: item.descriptionEn ?? "", ar: item.descriptionAr ?? "" },
        ...(item.optionGroups.length > 0 && {
          optionGroups: item.optionGroups.map((group) => ({
            id: String(group.id),
            name: { en: group.nameEn, ar: group.nameAr },
            options: group.options.map((option) => ({
              id: String(option.id),
              name: { en: option.nameEn, ar: option.nameAr },
              priceDelta: Number(option.priceDelta),
              isDefault: option.isDefault,
            })),
          })),
        }),
      })),
    ),
  };
}

/** Pass to `updateTag` after changing a category or a product. */
export const MENU_TAG = "menu";

const readCachedMenu = unstable_cache(readMenu, ["menu"], {
  tags: [MENU_TAG],
  // Saving in the console publishes at once. This is for changes made behind
  // its back, straight in the database.
  revalidate: 300,
});

/**
 * Cached in production, read fresh in `next dev`, and asked for only once per
 * page however many components want it.
 */
export const getMenu = cache(() =>
  process.env.NODE_ENV === "development"
    ? readMenu()
    : hot("menu", 5_000, readCachedMenu),
);

/* ── Home page sections ──────────────────────────────────────────────────── */

/** A section of the home page: the products wearing one badge, and its words. */
export interface Shelf {
  slug: string;
  tone: BadgeTone;
  /** The badge's name: the sticker above the title when no eyebrow is set. */
  name: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  link: { label: string; href: string } | null;
  /** Never empty: a badge nothing live wears has no section. */
  products: Product[];
}

/** The badges marked for the home page, in their order, with their words. */
async function readShelfBadges() {
  return prisma.productBadge.findMany({
    where: { featured: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    omit: { createdAt: true, updatedAt: true },
  });
}

const readCachedShelfBadges = unstable_cache(readShelfBadges, ["shelves"], {
  // A badge's words are saved with the badge, which clears the menu's tag.
  tags: [MENU_TAG],
  revalidate: 300,
});

const getShelfBadges = cache(() =>
  process.env.NODE_ENV === "development"
    ? readShelfBadges()
    : hot("shelves", 5_000, readCachedShelfBadges),
);

/**
 * The home page's product sections, one per badge marked for it, in the badge
 * order: up to `SHELF_MAX` of its live products each, in menu order.
 */
export async function getShelves(locale: string): Promise<Shelf[]> {
  const ar = locale === "ar";
  const [badges, { products }, shop] = await Promise.all([
    getShelfBadges(),
    getMenu(),
    getShop(locale),
  ]);
  const pick = (en: string | null, arabic: string | null) =>
    (ar ? arabic : en)?.trim() ?? "";

  return badges.flatMap((badge): Shelf[] => {
    const wearing = products
      .filter((product) => product.badge?.slug === badge.slug)
      .slice(0, SHELF_MAX);
    if (wearing.length === 0) return [];

    const name = ar ? badge.nameAr : badge.nameEn;
    const label = pick(badge.linkLabelEn, badge.linkLabelAr);
    const href = badge.linkHref || BADGE_MENU;
    return [
      {
        slug: badge.slug,
        tone: badge.tone,
        name,
        eyebrow: pick(badge.eyebrowEn, badge.eyebrowAr),
        title: pick(badge.titleEn, badge.titleAr) || name,
        subtitle: pick(badge.subtitleEn, badge.subtitleAr),
        link: label
          ? {
              label,
              href:
                href === BADGE_MENU
                  ? badgeMenuPath(badge.slug)
                  : ownContactLink(href, shop),
            }
          : null,
        products: wearing,
      },
    ];
  });
}
