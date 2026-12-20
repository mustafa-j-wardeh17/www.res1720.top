import { loadEnvConfig } from "@next/env";
import { hashPassword } from "../lib/auth/password";
import { createPrisma } from "../lib/create-prisma";
import type { SitePage } from "../lib/generated/prisma/enums";
import { seedMenu } from "./seed/menu";
import { PAGE_SEED, type Copy, type SectionSeed } from "./seed/pages";
import { META_SEED, ORDER_SEED, SHOP_SEED } from "./seed/shop";

/**
 * Creates the owner's account, and fills the shop's details, the page settings
 * and the menu with what the site shipped with.
 *
 *     npm run db:seed
 *
 * Safe to run at any time, on any database: an owner, a section or a menu that
 * already exists is left exactly as it is, so re-seeding never undoes an edit.
 */

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

/** `pair("title", { en, ar })` → `{ titleEn, titleAr }`. */
function pair<K extends string>(field: K, copy: Copy) {
  return { [`${field}En`]: copy.en, [`${field}Ar`]: copy.ar } as Record<
    `${K}En` | `${K}Ar`,
    string
  >;
}

/** Nested create for a list, numbered in the order it was written. */
function rows<T, R>(items: T[] | undefined, toRow: (item: T) => R) {
  return {
    create: (items ?? []).map((item, sortOrder) => ({
      ...toRow(item),
      sortOrder,
    })),
  };
}

function sectionData(page: SitePage, s: SectionSeed) {
  return {
    page,
    key: s.key,
    ...(s.badge && pair("badge", s.badge)),
    ...(s.title && pair("title", s.title)),
    ...(s.subtitle && pair("subtitle", s.subtitle)),
    revisedOn: s.revisedOn ? new Date(s.revisedOn) : null,

    hero: s.hero && {
      create: {
        image: s.hero.image,
        ...pair("imageAlt", s.hero.imageAlt),
        ...pair("posterOne", s.hero.posterOne),
        ...pair("posterTwo", s.hero.posterTwo),
        ...pair("titleLineOne", s.hero.titleLineOne),
        ...pair("titleLineTwo", s.hero.titleLineTwo),
        ...pair("word", s.hero.word),
        ...pair("secondarySubtitle", s.hero.secondarySubtitle),
      },
    },
    story: s.story && {
      create: {
        image: s.story.image,
        ...pair("imageAlt", s.story.imageAlt),
        sinceYear: s.story.sinceYear,
        ...pair("details", s.story.details),
      },
    },

    buttons: rows(s.buttons, (b) => ({
      ...pair("label", b.label),
      href: b.href,
      icon: b.icon,
    })),
    inputs: {
      create: Object.entries(s.inputs ?? {}).map(([field, copy]) => ({
        field: field as keyof NonNullable<SectionSeed["inputs"]>,
        ...pair("placeholder", copy),
      })),
    },
    texts: rows(s.texts, (copy) => pair("text", copy)),
    entries: rows(s.entries, (e) => ({
      ...pair("title", e.title),
      ...pair("description", e.description),
    })),
    galleryItems: rows(s.galleryItems, (g) => ({
      image: g.image,
      ...pair("title", g.title),
    })),
    reviews: rows(s.reviews, (r) => ({
      rating: r.rating,
      ...pair("comment", r.comment),
      ...pair("owner", r.owner),
    })),
    stats: rows(s.stats, (x) => ({
      ...pair("value", x.value),
      ...pair("title", x.title),
    })),
    teamMembers: rows(s.teamMembers, (m) => ({
      image: m.image,
      ...pair("name", m.name),
      ...pair("position", m.position),
      ...pair("description", m.description),
    })),
    locations: rows(s.locations, (l) => ({
      ...pair("city", l.city),
      ...pair("address", l.address),
      dayStart: l.dayStart,
      dayEnd: l.dayEnd,
      opensAt: l.opensAt,
      closesAt: l.closesAt,
    })),
    channels: rows(s.channels, (c) => ({
      icon: c.icon,
      ...pair("title", c.title),
      ...pair("subtitle", c.subtitle),
      ...pair("linkLabel", c.linkLabel),
      href: c.href,
    })),
    socialLinks: rows(s.socialLinks, (l) => ({
      ...pair("title", l.title),
      href: l.href,
    })),
  };
}

/** ADMIN_USERNAME and ADMIN_PASSWORD matter once, the first time this runs. */
async function seedOwner(prisma: ReturnType<typeof createPrisma>) {
  if (await prisma.user.findFirst({ where: { role: "owner" } })) {
    console.log("Owner: already there.");
    return;
  }

  const username = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (password.length < 8) {
    console.warn(
      "Owner: not created. Set ADMIN_PASSWORD in .env to at least 8 characters, then seed again.",
    );
    return;
  }
  await prisma.user.create({
    data: {
      username,
      role: "owner",
      nameEn: "Admin",
      nameAr: "المدير",
      passwordHash: await hashPassword(password),
    },
  });
  console.log(`Owner: created "${username}".`);
}

/** The shop's own row, and what search engines see of each page. */
async function seedFacts(prisma: ReturnType<typeof createPrisma>) {
  const { address, blurb, madeIn, ...shop } = SHOP_SEED;
  const { count } = await prisma.shopSettings.createMany({
    data: {
      id: 1,
      ...shop,
      ...pair("address", address),
      ...pair("blurb", blurb),
      ...pair("madeIn", madeIn),
    },
    skipDuplicates: true,
  });
  console.log(
    count ? "Shop details: created." : "Shop details: already there.",
  );

  const metas = await prisma.pageMeta.createMany({
    data: Object.entries(META_SEED).map(([page, { title, description }]) => ({
      page: page as SitePage,
      ...pair("title", title),
      ...pair("description", description),
    })),
    skipDuplicates: true,
  });
  console.log(`Search texts: ${metas.count} pages created.`);
}

/** How orders are taken, and where the shop delivers. */
async function seedOrdering(prisma: ReturnType<typeof createPrisma>) {
  const { count } = await prisma.orderSettings.createMany({
    data: {
      id: 1,
      freeDeliveryOverEnabled: true,
      freeDeliveryOver: ORDER_SEED.freeDeliveryOver,
    },
    skipDuplicates: true,
  });
  console.log(
    count ? "Ordering: created." : "Ordering: already there.",
  );

  // Areas the owner deleted stay deleted: only an empty list is filled.
  if (await prisma.deliveryArea.count()) return;
  await prisma.deliveryArea.createMany({
    data: ORDER_SEED.areas.map((area, sortOrder) => ({
      nameEn: area.en,
      nameAr: area.ar,
      fee: area.fee,
      sortOrder,
    })),
  });
  console.log(`Delivery areas: ${ORDER_SEED.areas.length} created.`);
}

async function main() {
  const prisma = createPrisma();
  try {
    await seedOwner(prisma);
    await seedFacts(prisma);
    await seedOrdering(prisma);

    const products = await seedMenu(prisma);
    console.log(
      products ? `Menu: ${products} products created.` : "Menu: already there.",
    );

    const all = Object.entries(PAGE_SEED).flatMap(([page, sections]) =>
      sections.map((section) => ({ page: page as SitePage, section })),
    );
    // Sections that borrow another page's content need it to exist first.
    const ordered = [
      ...all.filter(({ section }) => !section.source),
      ...all.filter(({ section }) => section.source),
    ];

    let created = 0;
    for (const { page, section } of ordered) {
      const where = { page_key: { page, key: section.key } };
      if (await prisma.pageSection.findUnique({ where })) continue;

      const source =
        section.source &&
        (await prisma.pageSection.findUniqueOrThrow({
          where: { page_key: section.source },
        }));

      await prisma.pageSection.create({
        data: {
          ...sectionData(page, section),
          ...(source && { source: { connect: { id: source.id } } }),
        },
      });
      created += 1;
    }

    console.log(
      `Page settings: ${created} sections created, ${ordered.length - created} already there.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
