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
  rank: number;
}

/** One choice within a group: "200g" / "٢٠٠غ". */
export interface ProductOption {
  id: string;
  name: Bilingual;
  priceDelta: number;
  isDefault?: boolean;
}

/** One question about an item, answered with exactly one option. */
export interface ProductOptionGroup {
  id: string;
  name: Bilingual; // like Beef weight وزن اللحم
  options: ProductOption[];
}

export interface Product {
  id: string;
  cat: string;
  images: string[];
  price: number;
  badge: MenuBadge | null;
  name: Bilingual;
  desc: Bilingual;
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
  unitPrice: number;
  qty: number;
}

export type OrderType = "delivery" | "pickup";

/* ── Shop ──────────────────────────────────────────────────────────────── */

export interface OpeningHours {
  dayStart: WeekDay;
  dayEnd: WeekDay;
  opensAt: string;
  closesAt: string;
}

/** The facts every page relies on, in one language. */
export interface Shop {
  whatsapp: string;
  phone: string;
  email: string;
  address: string;
  blurb: string;
  madeIn: string;
  hours: OpeningHours | null;
}
