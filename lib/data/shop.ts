import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { OWN_CONTACTS } from "@/lib/page-settings";
import { prisma } from "@/lib/prisma";
import type { Locale, Shop } from "@/lib/types";
import { mailLink, telLink, waLink } from "@/lib/whatsapp";
import { hot } from "@/lib/hot-cache";


export const PAGE_SETTINGS_TAG = "page-settings";

/** The one row of `shop_settings`. */
export const SHOP_ID = 1;

async function readShop(locale: Locale): Promise<Shop> {
  const hours = { dayStart: true, dayEnd: true, opensAt: true, closesAt: true };
  const [row, branch, location] = await Promise.all([
    prisma.shopSettings.findUnique({ where: { id: SHOP_ID } }),
    // The shop's hours are its first open branch's (Dashboard → Branches)…
    prisma.branch.findFirst({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: hours,
    }),
    // …or, with every branch closed, what About said before branches.
    prisma.pageLocation.findFirst({
      where: { section: { page: "about", key: "locations" } },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: hours,
    }),
  ]);
  // Better no page than one whose order button leads nowhere.
  if (!row) {
    throw new Error("shop_settings is empty. Fill it with: npm run db:seed");
  }

  const ar = locale === "ar";
  return {
    whatsapp: row.whatsapp,
    phone: row.phone,
    email: row.email,
    address: ar ? row.addressAr : row.addressEn,
    blurb: ar ? row.blurbAr : row.blurbEn,
    madeIn: ar ? row.madeInAr : row.madeInEn,
    hours: branch ?? location,
  };
}

const readCachedShop = unstable_cache(readShop, ["shop"], {
  tags: [PAGE_SETTINGS_TAG],
  revalidate: 300,
});


export const ownContactLink = (href: string, shop: Shop) =>
  ({
    [OWN_CONTACTS.whatsapp]: waLink(shop.whatsapp),
    [OWN_CONTACTS.phone]: telLink(shop.phone),
    [OWN_CONTACTS.email]: mailLink(shop.email),
  })[href] ?? href;

export const getShop = cache((locale: string): Promise<Shop> => {
  const lang: Locale = locale === "ar" ? "ar" : "en";
  return process.env.NODE_ENV === "development"
    ? readShop(lang)
    : hot(`shop:${lang}`, 5_000, () => readCachedShop(lang));
});
