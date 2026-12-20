/**
 * Domain types shared by the storefront and the admin console.
 *
 * The database's own shapes stay inside lib/data/: its loaders turn rows into
 * these, so a column can move without a component noticing.
 */

import type { BadgeTone, WeekDay } from "@/lib/generated/prisma/enums";

export type Locale = "ar" | "en";

/** Every user-visible string that a shop owner can edit exists in both languages. */
export interface Bilingual {
  en: string;
  ar: string;
}

/** The sticker on a product's card, as staff named and coloured it. */
export interface MenuBadge {
  slug: string;
  name: Bilingual;
  tone: BadgeTone;
  /** Its place in the badge list: lower comes first in the "Featured" sort. */
  rank: number;
}

/** One choice within a group: "200g" / "٢٠٠غ". */
export interface ProductOption {
  /** Unique within the product. */
  id: string;
  name: Bilingual;
  /** ₪ added to the product's base price; negative makes it cheaper. */
  priceDelta: number;
  /** Preselected on the card. The first option wins if none is marked. */
  isDefault?: boolean;
}

/** One question about an item, answered with exactly one option. */
export interface ProductOptionGroup {
  id: string;
  name: Bilingual;
  /** Never empty. */
  options: ProductOption[];
}

export interface Product {
  id: string;
  /** The slug of its category. */
  cat: string;
  /** The default photo first. Empty when the item has none yet. */
  images: string[];
  /** Base price in ₪, before any option is applied. */
  price: number;
  /** None when it wears no badge. */
  badge: MenuBadge | null;
  name: Bilingual;
  desc: Bilingual;
  /** Absent on items that come one way only. */
  optionGroups?: ProductOptionGroup[];
}

export interface MenuCategory {
  slug: string;
  name: Bilingual;
  desc: Bilingual;
  /** "" when it has none. */
  img: string;
}

/** What the shop is selling right now, in the order the owner set. */
export interface Menu {
  categories: MenuCategory[];
  products: Product[];
}

export interface CartLine {
  /** Identifies the product *and* its chosen options. */
  key: string;
  product: Product;
  options: ProductOption[];
  /** Price of one, options included. */
  unitPrice: number;
  qty: number;
}

export type OrderType = "delivery" | "pickup";

/* ── Shop ──────────────────────────────────────────────────────────────── */

export interface OpeningHours {
  dayStart: WeekDay;
  dayEnd: WeekDay;
  /** 24-hour "HH:MM". Midnight closing is "00:00". */
  opensAt: string;
  closesAt: string;
}

/** The facts every page relies on, in one language. */
export interface Shop {
  /** Digits only, country code first. */
  whatsapp: string;
  /** As it is printed. */
  phone: string;
  email: string;
  address: string;
  /** The line beside the logo in the footer. */
  blurb: string;
  madeIn: string;
  /** Of the first location on About. Null when there is none. */
  hours: OpeningHours | null;
}
