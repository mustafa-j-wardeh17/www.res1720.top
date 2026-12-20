import { BadgeTone } from "@/lib/generated/prisma/enums";

/**
 * Product badges, as both sides draw them: the sticker on the menu card, the
 * chip in the product table, and the picker and preview in the badge manager.
 * The colours are the brand's own (the `BadgeTone` enum), so a badge made in
 * the console can never clash with the card it sits on.
 */

export const BADGE_TONES = Object.values(BadgeTone);

/** Fill and lettering for each colour, with the lettering picked for contrast. */
export const BADGE_TONE: Record<BadgeTone, string> = {
  yolk: "bg-yolk text-ox",
  amber: "bg-amber text-ox",
  red: "bg-red text-white",
  ox: "bg-ox text-yolk",
  lime: "bg-lime text-ox",
  grass: "bg-grass text-ox",
  white: "bg-white text-ox",
};

/**
 * A badge's home-page section, on the page's cream: its headline is filled
 * with the badge's colour, and a blob of it drifts behind. White would vanish
 * as a blob, so it borrows yolk.
 */
export const BADGE_TITLE: Record<BadgeTone, string> = {
  yolk: "text-yolk",
  amber: "text-amber",
  red: "text-red",
  ox: "text-cream2",
  lime: "text-lime",
  grass: "text-grass",
  white: "text-white",
};
export const BADGE_BLOB: Record<BadgeTone, string> = {
  yolk: "bg-yolk",
  amber: "bg-amber",
  red: "bg-red",
  ox: "bg-ox",
  lime: "bg-lime",
  grass: "bg-grass",
  white: "bg-yolk",
};

/** Only as long as fits on a sticker. The column is this wide too. */
export const BADGE_NAME_MAX = 24;
export const BADGE_SLUG_MAX = 40;

/**
 * A home section's button may lead here: the menu, showing only the products
 * wearing the badge. Stored as this word rather than as the address, so it
 * still leads there after the slug changes.
 */
export const BADGE_MENU = "badge:menu";

/** Where the menu shows only one badge's products. */
export const badgeMenuPath = (slug: string) =>
  `/menu?badge=${encodeURIComponent(slug)}`;

/** The most products one home section carries. The carousel swipes the rest. */
export const SHELF_MAX = 12;

/**
 * The product list's "no badge" filter. Not shaped like a slug, so no badge
 * can ever be mistaken for it.
 */
export const WITHOUT_BADGE = "_none";
