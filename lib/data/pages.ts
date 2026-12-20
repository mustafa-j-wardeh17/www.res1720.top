import "server-only";
import { unstable_cache } from "next/cache";
import { get, set } from "react-hook-form";
import type { Prisma } from "@/lib/generated/prisma/client";
import { SitePage } from "@/lib/generated/prisma/enums";
import type { InputField } from "@/lib/generated/prisma/enums";
import {
  blankValue,
  inputsOf,
  RECORDS,
  TABS,
  type FieldDef,
  type PageSettings,
  type RecordDef,
  type SettingsRecord,
} from "@/lib/page-settings";
import { prisma } from "@/lib/prisma";
import type { Locale } from "@/lib/types";
import { getShop, ownContactLink, PAGE_SETTINGS_TAG, SHOP_ID } from "./shop";
import { hot } from "@/lib/hot-cache";

// ════════════════════════════════════════════════════════════════════════════
//  PAGE SETTINGS — reading
//
//  Two readers over the same tables:
//
//    getPageContent()   the storefront and GET /api/pages/[page]: one language,
//                       visible sections only
//    getPageSettings()  the console: both languages, hidden sections included
//
//  Saving is in `lib/actions/page-settings.ts`.
// ════════════════════════════════════════════════════════════════════════════

/** Every list comes back in the order the owner arranged it. */
const sorted = {
  orderBy: [{ sortOrder: "asc" as const }, { id: "asc" as const }],
};

export const SECTION_INCLUDE = {
  hero: true,
  story: true,
  inputs: true,
  buttons: sorted,
  texts: sorted,
  entries: sorted,
  galleryItems: sorted,
  reviews: sorted,
  stats: sorted,
  teamMembers: sorted,
  locations: sorted,
  channels: sorted,
  socialLinks: sorted,
} satisfies Prisma.PageSectionInclude;

export type SectionRow = Prisma.PageSectionGetPayload<{
  include: typeof SECTION_INCLUDE;
}>;

/* ── One language ────────────────────────────────────────────────────────── */

/** `"title"` for any row that has both `titleEn` and `titleAr`. */
type CopyField<T> = {
  [K in keyof T]: K extends `${infer F}En`
    ? `${F}Ar` extends keyof T
      ? F
      : never
    : never;
}[keyof T] &
  string;

type Translate = <T extends object>(row: T, field: CopyField<T>) => string;

const picker =
  (locale: Locale): Translate =>
  (row, field) =>
    (row as Record<string, string | null>)[
      `${field}${locale === "ar" ? "Ar" : "En"}`
    ] ?? "";

/* ── Section shapes ──────────────────────────────────────────────────────── */

const head = (s: SectionRow, t: Translate) => ({
  badge: t(s, "badge"),
  title: t(s, "title"),
  subtitle: t(s, "subtitle"),
});

/** A button needs words on it and somewhere to go. */
const links = (s: SectionRow, t: Translate) =>
  s.buttons.flatMap((b) =>
    b.href && t(b, "label") ? [{ label: t(b, "label"), href: b.href }] : [],
  );

const entries = (s: SectionRow, t: Translate) =>
  s.entries.map((e) => ({
    title: t(e, "title"),
    description: t(e, "description"),
  }));

const texts = (s: SectionRow, t: Translate) => s.texts.map((x) => t(x, "text"));

const placeholder = (s: SectionRow, t: Translate, field: InputField) => {
  const input = s.inputs.find((i) => i.field === field);
  return input ? t(input, "placeholder") : "";
};

const banner = (s: SectionRow, t: Translate) => ({
  ...head(s, t),
  link: links(s, t).at(0) ?? null,
});

const craft = (s: SectionRow, t: Translate) =>
  s.entries.length > 0 && { ...head(s, t), steps: entries(s, t) };

/**
 * "Where to find us". Shown whenever it is switched on: the cards are the
 * open branches (components/site/branches.tsx). These written places are
 * only what it falls back to while every branch is closed.
 */
const locations = (s: SectionRow, t: Translate) => ({
  items: s.locations.map((l) => ({
    city: t(l, "city"),
    address: t(l, "address"),
    dayStart: l.dayStart,
    dayEnd: l.dayEnd,
    opensAt: l.opensAt,
    closesAt: l.closesAt,
  })),
});

const legalHero = (s: SectionRow, t: Translate) => ({
  badge: t(s, "badge"),
  title: t(s, "title"),
  /** ISO date, or null when the owner has not set one. */
  revisedOn: s.revisedOn?.toISOString().slice(0, 10) ?? null,
});

const articles = (s: SectionRow, t: Translate) =>
  s.entries.length > 0 && { items: entries(s, t) };

/**
 * What each page is made of, in the order it is laid out.
 *
 * This is the contract between the tables and the components: a section's type
 * is whatever its function returns, so `PageContent<"home">["hero"]` is always
 * in step with the query above it.
 *
 * A function may also return nothing at all: a gallery without photos, or a
 * hero without its row, leaves the page as if it were hidden.
 */
const PAGES = {
  home: {
    hero: (s: SectionRow, t: Translate) =>
      s.hero && {
        eyebrow: t(s, "badge"),
        image: s.hero.image,
        imageAlt: t(s.hero, "imageAlt"),
        posterOne: t(s.hero, "posterOne"),
        posterTwo: t(s.hero, "posterTwo"),
        titleLineOne: t(s.hero, "titleLineOne"),
        titleLineTwo: t(s.hero, "titleLineTwo"),
        word: t(s.hero, "word"),
        subtitle: t(s, "subtitle"),
        secondarySubtitle: t(s.hero, "secondarySubtitle"),
        links: links(s, t),
      },
    marquee: (s: SectionRow, t: Translate) =>
      s.texts.length > 0 && { items: texts(s, t) },
    loyalty: banner,
    // Then a section for every badge marked for the home page: see
    // `getShelves()` in menu.ts. The badge form writes them.
    craft,
    coverage: (s: SectionRow, t: Translate) =>
      s.texts.length > 0 && {
        ...head(s, t),
        destinations: texts(s, t),
      },
    gallery: (s: SectionRow, t: Translate) =>
      s.galleryItems.length > 0 && {
        badge: t(s, "badge"),
        title: t(s, "title"),
        items: s.galleryItems.map((g) => ({
          image: g.image,
          title: t(g, "title"),
        })),
      },
    reviews: (s: SectionRow, t: Translate) =>
      s.reviews.length > 0 && {
        badge: t(s, "badge"),
        title: t(s, "title"),
        items: s.reviews.map((r) => ({
          rating: r.rating,
          comment: t(r, "comment"),
          owner: t(r, "owner"),
        })),
      },
    newsletter: (s: SectionRow, t: Translate) => ({
      title: t(s, "title"),
      subtitle: t(s, "subtitle"),
      emailPlaceholder: placeholder(s, t, "email"),
      buttonLabel: s.buttons[0] ? t(s.buttons[0], "label") : "",
    }),
  },

  menu: {
    hero: (s: SectionRow, t: Translate) => ({
      ...head(s, t),
      searchPlaceholder: placeholder(s, t, "search"),
    }),
  },

  about: {
    lede: head,
    story: (s: SectionRow, t: Translate) =>
      s.story && {
        title: t(s, "title"),
        image: s.story.image,
        imageAlt: t(s.story, "imageAlt"),
        sinceYear: s.story.sinceYear,
        paragraphs: t(s.story, "details")
          .split(/\r?\n\s*\r?\n/)
          .filter(Boolean),
      },
    stats: (s: SectionRow, t: Translate) =>
      s.stats.length > 0 && {
        items: s.stats.map((x) => ({
          value: t(x, "value"),
          title: t(x, "title"),
        })),
      },
    craft,
    team: (s: SectionRow, t: Translate) =>
      s.teamMembers.length > 0 && {
        title: t(s, "title"),
        subtitle: t(s, "subtitle"),
        members: s.teamMembers.map((m) => ({
          image: m.image,
          name: t(m, "name"),
          position: t(m, "position"),
          description: t(m, "description"),
        })),
      },
    locations,
    press: (s: SectionRow, t: Translate) =>
      s.texts.length > 0 && {
        title: t(s, "title"),
        items: texts(s, t),
      },
  },

  contact: {
    lede: head,
    channels: (s: SectionRow, t: Translate) =>
      s.channels.length > 0 && {
        title: t(s, "title"),
        items: s.channels.map((c) => ({
          icon: c.icon,
          title: t(c, "title"),
          subtitle: t(c, "subtitle"),
          linkLabel: t(c, "linkLabel"),
          href: c.href,
        })),
      },
    form: (s: SectionRow, t: Translate) => ({
      title: t(s, "title"),
      subtitle: t(s, "subtitle"),
      namePlaceholder: placeholder(s, t, "name"),
      phonePlaceholder: placeholder(s, t, "phone"),
      emailPlaceholder: placeholder(s, t, "email"),
      messagePlaceholder: placeholder(s, t, "message"),
      topics: texts(s, t),
      buttonLabel: s.buttons[0] ? t(s.buttons[0], "label") : "",
      buttonIcon: s.buttons[0]?.icon ?? null,
    }),
    responseTimes: (s: SectionRow, t: Translate) =>
      s.texts.length > 0 && {
        title: t(s, "title"),
        items: texts(s, t),
      },
    social: (s: SectionRow, t: Translate) =>
      s.socialLinks.length > 0 && {
        title: t(s, "title"),
        links: s.socialLinks.map((l) => ({
          title: t(l, "title"),
          href: l.href,
        })),
      },
    locations,
  },

  faq: {
    hero: head,
    faqs: articles,
    cta: (s: SectionRow, t: Translate) => ({
      title: t(s, "title"),
      subtitle: t(s, "subtitle"),
      links: links(s, t),
    }),
  },

  terms: { hero: legalHero, articles },
  privacy: { hero: legalHero, articles },
} satisfies Record<
  SitePage,
  Record<string, (section: SectionRow, t: Translate) => unknown>
>;

type Pages = typeof PAGES;

/** A page's visible sections. A section the owner hid is simply absent. */
export type PageContent<P extends SitePage> = {
  [K in keyof Pages[P]]?: Pages[P][K] extends (...args: never[]) => infer R
    ? Exclude<R, null | undefined | false>
    : never;
};

/** The content of one section, for typing the component that renders it. */
export type SectionContent<
  P extends SitePage,
  K extends keyof Pages[P],
> = NonNullable<PageContent<P>[K]>;

/* ── Storefront reader ───────────────────────────────────────────────────── */

async function readPage(page: SitePage, locale: Locale) {
  // The page's own sections, plus the ones on other pages that it re-uses.
  const [rows, shop] = await Promise.all([
    prisma.pageSection.findMany({
      where: { OR: [{ page }, { reusedBy: { some: { page } } }] },
      include: SECTION_INCLUDE,
    }),
    getShop(locale),
  ]);

  const current = <T extends { href: string | null }>(row: T): T => ({
    ...row,
    href: row.href && ownContactLink(row.href, shop),
  });

  const t = picker(locale);
  const content: Record<string, unknown> = {};

  for (const [key, shape] of Object.entries(PAGES[page])) {
    const row = rows.find((r) => r.page === page && r.key === key);
    if (!row?.visible) continue;
    const source = row.sourceId ? rows.find((r) => r.id === row.sourceId) : row;
    const shaped =
      source &&
      shape(
        {
          ...source,
          buttons: source.buttons.map(current),
          channels: source.channels.map(current),
        },
        t,
      );
    if (shaped) content[key] = shaped;
  }

  return content;
}

/**
 * One page, in one language, without its hidden sections.
 *
 * Cached in production, because every document here is rendered per request and
 * the copy changes a few times a year. Saving in the console clears the cache at
 * once; the minute is for changes made straight in the database. `next dev`
 * reads through.
 */
export async function getPageContent<P extends SitePage>(
  page: P,
  locale: string,
): Promise<PageContent<P>> {
  const lang: Locale = locale === "ar" ? "ar" : "en";
  const read = () => readPage(page, lang);

  const content =
    process.env.NODE_ENV === "development"
      ? await read()
      : await hot(`page:${page}:${lang}`, 5_000, () =>
          unstable_cache(read, ["page-content", page, lang], {
            tags: [PAGE_SETTINGS_TAG],
            revalidate: 300,
          })(),
        );

  return content as PageContent<P>;
}

export function isSitePage(value: string): value is SitePage {
  return Object.hasOwn(SitePage, value);
}

/** What search engines and shared links say about a page. */
export async function getPageMeta(page: SitePage, locale: string) {
  const ar = locale === "ar";
  const read = async () => {
    const row = await prisma.pageMeta.findUnique({ where: { page } });
    return (
      row && {
        title: ar ? row.titleAr : row.titleEn,
        description: ar ? row.descriptionAr : row.descriptionEn,
      }
    );
  };
  return process.env.NODE_ENV === "development"
    ? read()
    : hot(`meta:${page}:${ar ? "ar" : "en"}`, 5_000, () =>
        unstable_cache(read, ["page-meta", page, ar ? "ar" : "en"], {
          tags: [PAGE_SETTINGS_TAG],
          revalidate: 300,
        })(),
      );
}

/* ── Console reader ──────────────────────────────────────────────────────── */

/** A stored value the way its input holds it. */
function toInput(
  field: Exclude<
    ReturnType<typeof inputsOf>[number],
    { kind: "copy" | "list" }
  >,
  value: unknown,
): unknown {
  if (value === null || value === undefined) return blankValue(field);
  switch (field.kind) {
    case "image":
      return { src: value, upload: null };
    case "month":
      return (value as Date).toISOString().slice(0, 10);
    case "whatsapp":
      return `+${value}`;
    case "year":
    case "money":
      return String(value);
    default:
      return value;
  }
}

/** Takes out of a database row what the form edits, and nothing else. */
export function readFields(fields: FieldDef[], row: object) {
  const record: Record<string, unknown> = {};
  for (const field of inputsOf(fields)) {
    const { name } = field;
    if (field.kind === "list") {
      const rows = get(row, name) as { id: number }[];
      record[name] = rows.map((item) => ({
        id: item.id,
        ...readFields(field.fields, item),
      }));
    } else if (field.kind === "copy") {
      for (const language of ["En", "Ar"]) {
        set(record, name + language, get(row, name + language) ?? "");
      }
    } else {
      set(record, name, toInput(field, get(row, name)));
    }
  }
  return record;
}

/** Placeholders are found by the field they belong to, not by position. */
export const withInputsByField = (section: SectionRow) => ({
  ...section,
  inputs: Object.fromEntries(section.inputs.map((i) => [i.field, i])),
});

/**
 * Everything the customization page edits: every section of every page, hidden
 * ones included, in both languages. Never cached — an editor must not open on
 * yesterday's text.
 */
export async function getPageSettings(): Promise<PageSettings> {
  const [sections, metas, shop] = await Promise.all([
    prisma.pageSection.findMany({ include: SECTION_INCLUDE }),
    prisma.pageMeta.findMany(),
    prisma.shopSettings.findUnique({ where: { id: SHOP_ID } }),
  ]);

  const read = ({ table, tab, key, fields }: RecordDef) => {
    if (table === "section") {
      const row = sections.find((s) => s.page === tab && s.key === key);
      // Nothing to edit until the seed has put it there.
      if (!row) return null;
      return {
        version: row.updatedAt.toISOString(),
        visible: row.visible,
        ...readFields(fields, withInputsByField(row)),
      };
    }
    const row = table === "shop" ? shop : metas.find((m) => m.page === tab);
    return {
      version: row?.updatedAt.toISOString() ?? "",
      ...readFields(fields, row ?? {}),
    };
  };

  const settings = Object.fromEntries(
    TABS.map((tab) => [tab.key, {} as Record<string, SettingsRecord>]),
  ) as PageSettings;
  for (const record of RECORDS) {
    const values = read(record);
    if (values) settings[record.tab][record.key] = values;
  }
  return settings;
}
