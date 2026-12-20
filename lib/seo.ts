import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { locales, routing, type Locale } from "@/i18n/routing";
import {
  getPageContent,
  getPageMeta,
  type PageContent,
} from "@/lib/data/pages";
import { getShop } from "@/lib/data/shop";
import type { SitePage } from "@/lib/generated/prisma/enums";
import { splitWeek } from "@/lib/hours";
import type { OpeningHours } from "@/lib/types";
import { telLink, waLink } from "@/lib/whatsapp";


export const SITE_URL = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.res1720.top",
);


export const SITE_PATHS = [
  "",
  "/menu",
  "/about",
  "/contact",
  "/faq",
  "/terms",
  "/privacy",
] as const;

export type SitePath = (typeof SITE_PATHS)[number];


const OG_LOCALE: Record<Locale, string> = {
  ar: "ar_PS",
  en: "en_US",
};

export function localePath(locale: string, path: string): string {
  return `/${locale}${path}`;
}

/**
 * Self-canonical plus the full `hreflang` set for one page.
 *
 * `x-default` points at the default locale (Arabic): it is what Google serves
 * when the visitor's language matches neither, and omitting it makes the
 * cluster ambiguous.
 */
export function buildAlternates(locale: string, path: string) {
  return {
    canonical: localePath(locale, path),
    languages: {
      ...Object.fromEntries(locales.map((l) => [l, localePath(l, path)])),
      "x-default": localePath(routing.defaultLocale, path),
    },
  };
}

/**
 * The generated share card for a locale, named explicitly.
 *
 * It is produced by `app/[locale]/opengraph-image.tsx`, and Next will inject it
 * into a page's `<head>` on its own — but *only* when `generateMetadata`
 * returns no `openGraph` key whatsoever. Returning one to set `og:url`,
 * `og:site_name` and `og:locale` silently drops the generated image, even if
 * `images` is left undefined. So the card is pointed at by hand instead.
 *
 * The URL is the route without Next's cache-busting query, which serves the
 * same bytes; keep it in step with the location of the file above.
 */
function shareCard(locale: string) {
  return {
    url: `/${locale}/opengraph-image`,
    width: 1200,
    height: 630,
    alt: "SMASHFIRE",
  };
}

/**
 * The complete metadata block for one storefront page.
 *
 * The title and description are the owner's, written in both languages on the
 * page's tab of the customization page. The words the app shipped with stand in
 * until the database has some.
 */
export async function pageMetadata({
  locale,
  path,
  page,
}: {
  locale: string;
  path: SitePath;
  page: SitePage;
}): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "meta.home" });
  const { title, description } = (await getPageMeta(page, locale)) ?? {
    title: t("title"),
    description: t("description"),
  };
  const alternates = buildAlternates(locale, path);

  return {
    title,
    description,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      siteName: "SMASHFIRE",
      locale: OG_LOCALE[locale as Locale] ?? OG_LOCALE.ar,
      type: "website",
      images: [shareCard(locale)],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [shareCard(locale)],
    },
  };
}

// ════════════════════════════════════════════════════════════════════════════
//  STRUCTURED DATA
// ════════════════════════════════════════════════════════════════════════════
//
//  A `Restaurant` node is what turns a plain blue link into a rich result: the
//  opening hours, the price band, the star of a map pack listing. For a shop
//  whose customers search "burger Hebron" on a phone, it is worth more than any
//  amount of copy tuning.
//
//  Everything below is something the site already says — the shop's details, the
//  first location's hours, the delivery towns, the social links. No fact about
//  the business is written here, so there is nothing that can go stale
//  independently of the pages it describes.

const openingHours = (hours: OpeningHours) => ({
  "@type": "OpeningHoursSpecification",
  dayOfWeek: splitWeek(hours).open.map(
    (day) => day[0].toUpperCase() + day.slice(1),
  ),
  opens: hours.opensAt,
  // Midnight expressed as the last minute of the day. `00:00` would be read as
  // a closing time *before* opening, which drops the whole node.
  closes: hours.closesAt === "00:00" ? "23:59" : hours.closesAt,
});

/** A profile, as opposed to the front page of the network it would be on. */
const isProfile = (href: string) =>
  URL.canParse(href) && new URL(href).pathname.length > 1;

/**
 * The `Restaurant` + `WebSite` graph for the home page of one locale.
 *
 * The two nodes are linked by `@id` rather than nested, so a crawler that
 * reaches either page understands they describe the same business.
 */
export async function restaurantJsonLd(
  locale: string,
  homeContent: PageContent<"home">,
) {
  const [brand, shop, meta, about, contact] = await Promise.all([
    getTranslations({ locale }),
    getShop(locale),
    getPageMeta("home", locale),
    getPageContent("about", locale),
    getPageContent("contact", locale),
  ]);
  const profiles = contact.social?.links.map((l) => l.href).filter(isProfile);

  const home = new URL(localePath(locale, ""), SITE_URL).toString();
  const restaurantId = `${SITE_URL.origin}/#restaurant`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Restaurant",
        "@id": restaurantId,
        name: brand("brand"),
        alternateName: "SMASHFIRE",
        ...(meta && { description: meta.description }),
        url: home,
        logo: new URL("/favicon/icon-512.png", SITE_URL).toString(),
        telephone: telLink(shop.phone).slice("tel:".length),
        email: shop.email,
        priceRange: "₪₪",
        currenciesAccepted: "ILS",
        paymentAccepted: "Cash",
        servesCuisine: ["Burgers", "American", "Fast Food"],
        ...(about.story && { foundingDate: String(about.story.sinceYear) }),
        address: {
          "@type": "PostalAddress",
          streetAddress: shop.address,
          addressCountry: "PS",
        },
        ...(homeContent.coverage && {
          areaServed: homeContent.coverage.destinations.map((name) => ({
            "@type": "City",
            name,
          })),
        }),
        ...(shop.hours && {
          openingHoursSpecification: [openingHours(shop.hours)],
        }),
        hasMenu: new URL(localePath(locale, "/menu"), SITE_URL).toString(),
        acceptsReservations: false,
        ...(profiles?.length && { sameAs: profiles }),
        // Ordering happens in WhatsApp, not in a checkout on the site — say so
        // rather than advertising a cart URL that only opens a drawer.
        potentialAction: {
          "@type": "OrderAction",
          target: waLink(shop.whatsapp),
          deliveryMethod: [
            "http://purl.org/goodrelations/v1#DeliveryModeOwnFleet",
            "http://purl.org/goodrelations/v1#DeliveryModePickUp",
          ],
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL.origin}/#website`,
        url: home,
        name: brand("brand"),
        ...(shop.blurb && { description: shop.blurb }),
        inLanguage: locale,
        publisher: { "@id": restaurantId },
      },
    ],
  };
}
