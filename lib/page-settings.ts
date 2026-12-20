import type { SectionKey, SitePage } from "@/lib/generated/prisma/enums";

// ════════════════════════════════════════════════════════════════════════════
//  What the customization page is made of.
//
//  Every tab, card and input is described here, once. The console draws its
//  form from it (components/admin/customization), `lib/schemas/page-settings.ts`
//  makes the rules from it, `lib/data/pages.ts` reads the tables by it and
//  `lib/actions/page-settings.ts` writes them. Adding a field is a column in
//  schema.prisma and a line here.
//
//  `name` is the path inside the record, which is also the path through the
//  database row. A `copy` field stands for the pair `${name}En` / `${name}Ar`.
//  `label` and `hint` are keys under `admin.cust.f`.
// ════════════════════════════════════════════════════════════════════════════

/** An input with nothing to configure beyond its name and label. */
interface Plain<K extends string> {
  kind: K;
  name: string;
  label: string;
}

export interface CopyDef extends Plain<"copy"> {
  /** The size of its column. */
  max: number;
  /** May be left out, in both languages. The page then closes the gap. */
  optional?: boolean;
  long?: boolean;
  hint?: string;
}

export interface ListDef {
  kind: "list";
  /** The relation in schema.prisma that holds the rows. */
  name: ListName;
  /** Its words, under `admin.cust.l`. */
  list: string;
  fields: FieldDef[];
  /** The section does fine without any. Others leave the page when empty. */
  optional?: boolean;
}

export type ListName =
  | "texts"
  | "entries"
  | "galleryItems"
  | "reviews"
  | "stats"
  | "teamMembers"
  | "locations"
  | "channels"
  | "socialLinks";

/** An input that holds one value, or one pair. */
export type LeafDef =
  | CopyDef
  | (Plain<"image"> & { contain?: boolean })
  /** Where a button goes: a page, one of the shop's contacts, any address. */
  | Plain<"link">
  /** A web address, such as a social profile. */
  | Plain<"url">
  | (Plain<"icon"> & { optional?: boolean })
  | Plain<"rating">
  | Plain<"year">
  | Plain<"month">
  | Plain<"day">
  | Plain<"time">
  | Plain<"whatsapp">
  | Plain<"phone">
  | Plain<"email">
  | (Plain<"money"> & { optional?: boolean; hint?: string });

export type FieldDef =
  | LeafDef
  /** Short inputs that share a line. */
  | { kind: "row"; fields: FieldDef[] }
  /** A titled box, e.g. "First link". `title` is a key under `admin.cust.g`. */
  | { kind: "group"; title: string; fields: FieldDef[] }
  /** Rows the owner can add, remove and reorder. */
  | ListDef;

/** Cards that are not a section of a page, so they have no "Show" switch. */
type FactsKey = "contactInfo" | "footer" | "seo";

export interface SectionDef {
  /** Names the card: `admin.cust.sections`. */
  key: SectionKey | FactsKey;
  fields: FieldDef[];
  /** The record it edits, when that is not called the same as the card. */
  record?: string;
  /** A sentence at the top of the card: `admin.cust.hints`. */
  hint?: string;
  /** Written on another tab; here it can only be shown or hidden. */
  from?: { page: SitePage; key: SectionKey };
  /** Also appears on this page, with its own switch. */
  alsoOn?: { page: SitePage; key: SectionKey };
}

/** The pages, and before them what all of them share. */
export type TabKey = "general" | SitePage;

export interface TabDef {
  key: TabKey;
  /** What "View page" opens. */
  path: string;
  sections: SectionDef[];
}

/* ── Building blocks ─────────────────────────────────────────────────────── */

const copy = (
  name: string,
  label: string,
  max: number,
  rest: Pick<CopyDef, "long" | "hint" | "optional"> = {},
): FieldDef => ({ kind: "copy", name, label, max, ...rest });

const optional = { optional: true };
const long = { long: true };

// The three that most sections open with.
const badge = copy("badge", "badge", 120, optional);
const title = copy("title", "title", 160);
const subtitle = copy("subtitle", "subtitle", 500, { ...long, ...optional });

const placeholder = (field: string) =>
  copy(`inputs.${field}.placeholder`, `${field}Ph`, 120);

/** A button that leads somewhere. Without words on it, it is not drawn. */
const button = (index: number, heading: string): FieldDef => ({
  kind: "group",
  title: heading,
  fields: [
    copy(`buttons.${index}.label`, "linkTitle", 80, optional),
    { kind: "link", name: `buttons.${index}.href`, label: "destination" },
  ],
});

/** The words on a button that sends a form. */
const submitLabel = copy("buttons.0.label", "buttonText", 80);

const lines = (list: string): ListDef => ({
  kind: "list",
  name: "texts",
  list,
  fields: [copy("text", "text", 255)],
});

const entries = (list: string): ListDef => ({
  kind: "list",
  name: "entries",
  list,
  fields: [
    copy("title", "title", 200),
    copy("description", "description", 5000, long),
  ],
});

const seo: SectionDef = {
  key: "seo",
  hint: "seo",
  fields: [
    copy("title", "seoTitle", 160),
    copy("description", "seoDescription", 320, long),
  ],
};

const legal: SectionDef[] = [
  {
    key: "hero",
    fields: [
      badge,
      title,
      { kind: "month", name: "revisedOn", label: "revisedOn" },
    ],
  },
  { key: "articles", fields: [entries("articles")] },
  seo,
];

/* ── The tabs ────────────────────────────────────────────────────────────── */

export const TABS: TabDef[] = [
  {
    key: "general",
    path: "/",
    // Three cards, one row: `shop_settings`.
    sections: [
      {
        key: "contactInfo",
        record: "shop",
        hint: "contactInfo",
        fields: [
          {
            kind: "row",
            fields: [
              { kind: "whatsapp", name: "whatsapp", label: "whatsapp" },
              { kind: "phone", name: "phone", label: "phone" },
              { kind: "email", name: "email", label: "email" },
            ],
          },
          copy("address", "shopAddress", 255),
        ],
      },
      {
        key: "footer",
        record: "shop",
        hint: "footer",
        fields: [
          copy("blurb", "blurb", 255, { ...long, ...optional }),
          copy("madeIn", "madeIn", 80, optional),
        ],
      },
    ],
  },
  {
    key: "home",
    path: "/",
    sections: [
      {
        key: "hero",
        fields: [
          {
            kind: "image",
            name: "hero.image",
            label: "heroImage",
            contain: true,
          },
          copy("hero.imageAlt", "imageAlt", 160),
          copy("badge", "eyebrow", 120, optional),
          copy("hero.posterOne", "posterOne", 80, optional),
          copy("hero.posterTwo", "posterTwo", 80, optional),
          copy("hero.titleLineOne", "titleLineOne", 40),
          copy("hero.titleLineTwo", "titleLineTwo", 40),
          copy("hero.word", "word", 40, optional),
          copy("subtitle", "heroSub", 500, { ...long, ...optional }),
          button(0, "firstLink"),
          button(1, "secondLink"),
          copy("hero.secondarySubtitle", "heroSubTwo", 500, {
            ...long,
            ...optional,
          }),
        ],
      },
      { key: "marquee", fields: [lines("phrases")] },
      {
        key: "loyalty",
        fields: [
          copy("badge", "title", 120, optional),
          copy("title", "offerLine", 160),
          copy("subtitle", "offerSub", 500, { ...long, ...optional }),
          button(0, "link"),
        ],
      },
      { key: "craft", fields: [], from: { page: "about", key: "craft" } },
      {
        key: "coverage",
        fields: [badge, title, subtitle, lines("destinations")],
      },
      {
        key: "gallery",
        fields: [
          badge,
          title,
          {
            kind: "list",
            name: "galleryItems",
            list: "photos",
            fields: [
              { kind: "image", name: "image", label: "image" },
              copy("title", "title", 80),
            ],
          },
        ],
      },
      {
        key: "reviews",
        fields: [
          badge,
          title,
          {
            kind: "list",
            name: "reviews",
            list: "reviews",
            fields: [
              copy("owner", "owner", 120),
              { kind: "rating", name: "rating", label: "rating" },
              copy("comment", "comment", 500, long),
            ],
          },
        ],
      },
      {
        key: "newsletter",
        fields: [title, subtitle, placeholder("email"), submitLabel],
      },
      seo,
    ],
  },
  {
    key: "menu",
    path: "/menu",
    sections: [
      { key: "hero", fields: [badge, title, subtitle, placeholder("search")] },
      seo,
    ],
  },
  {
    key: "about",
    path: "/about",
    sections: [
      { key: "lede", fields: [badge, title, subtitle] },
      {
        key: "story",
        fields: [
          { kind: "image", name: "story.image", label: "image" },
          copy("story.imageAlt", "imageAlt", 160),
          { kind: "year", name: "story.sinceYear", label: "sinceYear" },
          title,
          copy("story.details", "details", 5000, {
            ...long,
            hint: "paragraphs",
          }),
        ],
      },
      {
        key: "stats",
        fields: [
          {
            kind: "list",
            name: "stats",
            list: "stats",
            fields: [copy("value", "value", 40), copy("title", "title", 120)],
          },
        ],
      },
      {
        key: "craft",
        alsoOn: { page: "home", key: "craft" },
        fields: [badge, title, subtitle, entries("steps")],
      },
      {
        key: "team",
        fields: [
          title,
          subtitle,
          {
            kind: "list",
            name: "teamMembers",
            list: "people",
            fields: [
              { kind: "image", name: "image", label: "image" },
              copy("name", "name", 80),
              copy("position", "position", 80),
              copy("description", "description", 500, {
                ...long,
                ...optional,
              }),
            ],
          },
        ],
      },
      {
        key: "locations",
        hint: "locations",
        alsoOn: { page: "contact", key: "locations" },
        fields: [
          {
            kind: "list",
            name: "locations",
            list: "locations",
            fields: [
              copy("city", "city", 80),
              copy("address", "address", 255, long),
              {
                kind: "row",
                fields: [
                  { kind: "day", name: "dayStart", label: "dayStart" },
                  { kind: "day", name: "dayEnd", label: "dayEnd" },
                  { kind: "time", name: "opensAt", label: "opensAt" },
                  { kind: "time", name: "closesAt", label: "closesAt" },
                ],
              },
            ],
          },
        ],
      },
      { key: "press", fields: [title, lines("press")] },
      seo,
    ],
  },
  {
    key: "contact",
    path: "/contact",
    sections: [
      { key: "lede", fields: [badge, title, subtitle] },
      {
        key: "channels",
        fields: [
          copy("title", "channelsTitle", 160),
          {
            kind: "list",
            name: "channels",
            list: "channels",
            fields: [
              copy("title", "title", 80),
              { kind: "icon", name: "icon", label: "icon" },
              copy("subtitle", "subtitle", 255, { ...long, ...optional }),
              copy("linkLabel", "linkTitle", 80),
              { kind: "link", name: "href", label: "destination" },
            ],
          },
        ],
      },
      {
        key: "form",
        fields: [
          title,
          subtitle,
          placeholder("name"),
          placeholder("phone"),
          placeholder("email"),
          placeholder("message"),
          { ...lines("topics"), optional: true },
          submitLabel,
          {
            kind: "icon",
            name: "buttons.0.icon",
            label: "buttonIcon",
            optional: true,
          },
        ],
      },
      { key: "responseTimes", fields: [title, lines("lines")] },
      {
        key: "social",
        fields: [
          title,
          {
            kind: "list",
            name: "socialLinks",
            list: "links",
            fields: [
              copy("title", "title", 80),
              { kind: "url", name: "href", label: "link" },
            ],
          },
        ],
      },
      {
        key: "locations",
        fields: [],
        from: { page: "about", key: "locations" },
      },
      seo,
    ],
  },
  {
    key: "faq",
    path: "/faq",
    sections: [
      { key: "hero", fields: [badge, title, subtitle] },
      { key: "faqs", fields: [entries("questions")] },
      {
        key: "cta",
        fields: [
          title,
          subtitle,
          button(0, "firstLink"),
          button(1, "secondLink"),
        ],
      },
      seo,
    ],
  },
  { key: "terms", path: "/terms", sections: legal },
  { key: "privacy", path: "/privacy", sections: legal },
];

/** The website pages a button can lead to. */
export const PAGE_PATHS = TABS.filter(({ key }) => key !== "general").map(
  ({ key, path }) => ({ page: key, path }),
);

/**
 * Addresses that stand for "ours, whatever it is today". They are stored like
 * this and filled in from the shop settings when a page is read.
 */
export const OWN_CONTACTS = {
  whatsapp: "whatsapp:",
  phone: "tel:",
  email: "mailto:",
} as const;

/** More rows than any of the lists has room for. */
export const MAX_ROWS = 40;

/* ── Records: what is read and saved in one piece ────────────────────────── */

/**
 * One database row with everything that hangs off it, as the form holds it.
 * Number boxes hold text, pictures a `Photo`; the rest is as it is stored.
 */
export type SettingsRecord = Record<string, unknown> & {
  /**
   * When it was last saved. Sent back with a change, so that nobody saves over
   * a colleague's work without having seen it. "" if it never was.
   */
  version: string;
  /** Sections of a page only. */
  visible?: boolean;
};

export type PageSettings = Record<TabKey, Record<string, SettingsRecord>>;

export interface RecordDef {
  /** `home.hero`: where it sits in `PageSettings`, and its name in a save. */
  path: string;
  tab: TabKey;
  key: string;
  table: "section" | "meta" | "shop";
  fields: FieldDef[];
}

export const recordKey = (section: SectionDef) => section.record ?? section.key;

export const RECORDS: RecordDef[] = TABS.flatMap(({ key: tab, sections }) =>
  [...new Set(sections.map(recordKey))].map((key) => ({
    path: `${tab}.${key}`,
    tab,
    key,
    table: tab === "general" ? "shop" : key === "seo" ? "meta" : "section",
    fields: sections
      .filter((section) => recordKey(section) === key)
      .flatMap((section) => section.fields),
  })),
);

/** The inputs themselves, out of their rows and groups. Lists stay whole. */
export function inputsOf(fields: FieldDef[]): (LeafDef | ListDef)[] {
  return fields.flatMap((field) =>
    field.kind === "row" || field.kind === "group"
      ? inputsOf(field.fields)
      : field,
  );
}

/** A fresh list row: every input of the row, with something sensible in it. */
export function blankRow(fields: FieldDef[]): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const field of inputsOf(fields)) {
    if (field.kind === "copy") {
      row[`${field.name}En`] = "";
      row[`${field.name}Ar`] = "";
    } else if (field.kind !== "list") {
      row[field.name] = blankValue(field);
    }
  }
  return row;
}

/** What an input holds when there is nothing to put in it. */
export const blankValue = (field: Exclude<LeafDef, CopyDef>) =>
  field.kind === "icon" && field.optional ? null : BLANK[field.kind];

const BLANK: Record<Exclude<LeafDef["kind"], "copy">, unknown> = {
  image: null,
  link: "/",
  url: "",
  icon: "chat",
  rating: 5,
  year: "",
  month: "",
  day: "saturday",
  time: "10:00",
  whatsapp: "",
  phone: "",
  email: "",
  money: "",
};
