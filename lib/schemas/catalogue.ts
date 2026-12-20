import { z } from "zod";
import { safeLine, safeText } from "./safe-text";
import { BADGE_MENU, BADGE_NAME_MAX, BADGE_SLUG_MAX } from "@/lib/badges";
import { BadgeTone, PublishStatus } from "@/lib/generated/prisma/enums";
import { MAX_PRODUCT_PHOTOS } from "@/lib/upload-rules";
import { toLatinDigits } from "@/lib/utils";
import { leadsSomewhere, withScheme } from "./links";

/**
 * The category and product forms — same factory pattern as admin.ts, fed by
 * `useTranslations("admin.validation")`. The save actions parse with these
 * again, so a rule written here holds on both sides.
 */
type T = (key: string) => string;

const copy = (t: T) => ({
  nameEn: safeLine(t("noMarkup")).trim().min(1, t("nameEn")).max(80, t("nameLong")),
  nameAr: safeLine(t("noMarkup")).trim().min(1, t("nameAr")).max(80, t("nameLong")),
});

const slug = (t: T, max: number, long: string) =>
  z
    .string()
    .trim()
    .min(1, t("slug"))
    .max(max, t(long))
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, t("slugFormat"));

const details = (t: T) => ({
  ...copy(t),
  slug: slug(t, 80, "nameLong"),
  descEn: safeText(t("noMarkup")).trim().max(240, t("descLong")),
  descAr: safeText(t("noMarkup")).trim().max(240, t("descLong")),
  status: z.enum(PublishStatus),
});

/**
 * Number boxes hold text, so the form keeps exactly what was typed and the
 * schema turns it into a number. Arabic digits and decimal marks count, and so
 * does a proper minus sign.
 */
export const typed = (pattern: RegExp, message: string) =>
  z
    .string()
    .transform((v) =>
      toLatinDigits(v).replace("٫", ".").replace("−", "-").trim(),
    )
    .refine((v) => pattern.test(v), message)
    .transform(Number);

/** Shekels, with agorot if need be. */
export const MONEY = /^\d{1,5}(?:\.\d{1,2})?$/;
const SIGNED_MONEY = /^[+-]?\d{1,5}(?:\.\d{1,2})?$/;

/** For reading a box while it is being typed in, by the same rules. */
export const signedMoney = typed(SIGNED_MONEY, "");

/**
 * A photo in a form. A fresh one has the name its upload was given, and a `src`
 * only this browser can show. One that was already saved has its address.
 */
export const photo = z.object({
  src: z.string().max(600),
  upload: z.uuid().nullable(),
});
export type Photo = z.infer<typeof photo>;

/* ── Category ────────────────────────────────────────────────────────────── */

export const categorySchema = (t: T) =>
  z.object({
    ...details(t),
    order: typed(/^[1-9]\d{0,3}$/, t("order")),
    image: photo.nullable(),
  });

export type CategoryValues = z.input<ReturnType<typeof categorySchema>>;
export type CategoryParsed = z.output<ReturnType<typeof categorySchema>>;

/* ── Product ─────────────────────────────────────────────────────────────── */

/**
 * Options that are in the database carry their id, and keep it: a customer's
 * bag remembers what they picked by that number.
 */
const rowId = z.int().positive().nullable();

const option = (t: T) =>
  z.object({
    id: rowId,
    ...copy(t),
    priceDelta: typed(SIGNED_MONEY, t("priceDelta")),
    isDefault: z.boolean(),
  });

const optionGroup = (t: T) =>
  z.object({
    id: rowId,
    ...copy(t),
    options: z.array(option(t)).min(2, t("optionsMin")).max(12),
  });

export const productSchema = (t: T) =>
  z
    .object({
      ...details(t),
      category: z
        .string()
        .regex(/^[1-9]\d{0,9}$/, t("category"))
        .transform(Number),
      price: typed(MONEY, t("priceNumber")).refine((n) => n > 0, t("price")),
      /** A badge's id, or "" for none. A radio's value is text. */
      badge: z
        .string()
        .regex(/^(?:[1-9]\d{0,9})?$/, t("badgeGone"))
        .transform((v) => (v ? Number(v) : null)),
      images: z
        .array(photo.extend({ isDefault: z.boolean() }))
        .max(MAX_PRODUCT_PHOTOS, t("photosMax")),
      optionGroups: z.array(optionGroup(t)).max(6),
    })
    .refine((v) => v.status === "draft" || v.images.length > 0, {
      path: ["images"],
      message: t("photoRequired"),
      // Zod saves rules like this one for when every field is right. This one
      // needs only two of them, so it can speak up with the rest.
      when: ({ value }) =>
        Array.isArray((value as { images?: unknown }).images),
    })
    .refine(
      (v) =>
        v.optionGroups.reduce(
          (sum, group) =>
            sum + Math.min(...group.options.map((o) => o.priceDelta)),
          v.price,
        ) > 0,
      {
        path: ["price"],
        message: t("optionsTooLow"),
        // A sum, so every number in it has to be one first.
        when: ({ issues }) => issues.length === 0,
      },
    );

export type ProductValues = z.input<ReturnType<typeof productSchema>>;
export type ProductParsed = z.output<ReturnType<typeof productSchema>>;

/* ── Badge ───────────────────────────────────────────────────────────────── */

const badgeName = (t: T, missing: string) =>
  safeLine(t("noMarkup")).trim().min(1, t(missing)).max(BADGE_NAME_MAX, t("badgeLong"));

/** A line of the badge's home section. Empty is allowed: the rules are below. */
const line = (max: number) => safeLine().trim().max(max);

/** Lines that are written in both languages or in neither. */
const PAIRS = ["eyebrow", "subtitle", "linkLabel"] as const;

export const badgeSchema = (t: T) =>
  z
    .object({
      nameEn: badgeName(t, "nameEn"),
      nameAr: badgeName(t, "nameAr"),
      slug: slug(t, BADGE_SLUG_MAX, "slugLong"),
      tone: z.enum(BadgeTone),
      featured: z.boolean(),
      // Its section on the home page: asked for only while `featured` is on.
      eyebrowEn: line(120),
      eyebrowAr: line(120),
      titleEn: line(160),
      titleAr: line(160),
      subtitleEn: line(500),
      subtitleAr: line(500),
      linkLabelEn: line(80),
      linkLabelAr: line(80),
      /** A page, a contact, any address, or `BADGE_MENU`. */
      linkHref: line(500).transform(withScheme),
    })
    .superRefine(
      (v, ctx) => {
        // Off the home page, the section waits as it is, unchecked: its
        // inputs are folded away, and nobody can fix what they cannot see.
        if (!v.featured) return;
        const fix = (path: string, message: string) =>
          ctx.addIssue({ code: "custom", path: [path], message });

        if (!v.titleEn) fix("titleEn", t("sectionTitleEn"));
        if (!v.titleAr) fix("titleAr", t("sectionTitleAr"));
        for (const pair of PAIRS) {
          const en = v[`${pair}En`];
          const ar = v[`${pair}Ar`];
          if (en && !ar) fix(`${pair}Ar`, t("pairAr"));
          if (ar && !en) fix(`${pair}En`, t("pairEn"));
        }
        // A button needs somewhere to go; without words it is not drawn.
        if (v.linkLabelEn || v.linkLabelAr) {
          if (!v.linkHref) fix("linkHref", t("link"));
          else if (v.linkHref !== BADGE_MENU && !leadsSomewhere(v.linkHref)) {
            fix("linkHref", t("linkFormat"));
          }
        }
      },
      // Alongside the name and slug rules, not only once those pass: every
      // field here is text, so it is always there to be looked at.
      { when: ({ value }) => typeof value === "object" && value !== null },
    );

export type BadgeValues = z.input<ReturnType<typeof badgeSchema>>;
export type BadgeParsed = z.output<ReturnType<typeof badgeSchema>>;
