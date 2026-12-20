import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

/**
 * Every URL under a locale that matches nothing else.
 *
 * Without this file, `/ar/burgerz` never reaches the `[locale]` tree at all:
 * Next.js resolves an unmatched path at the routing layer and renders the root
 * `app/not-found.tsx`, which sits outside `NextIntlClientProvider` and outside
 * the storefront shell — so a mistyped link landed on a bare page in whichever
 * language the default happened to be. Claiming the path here and immediately
 * throwing turns it into an ordinary render of `(site)/not-found.tsx`: right
 * locale, header and footer around it, and still a real 404 status.
 *
 * Static segments always beat a catch-all, so no existing route is shadowed by
 * this — it only ever runs when nothing else matched.
 */

type Params = Promise<{ locale: string; rest: string[] }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.notFound" });

  return {
    title: t("title"),
    description: t("description"),
    // Next injects `noindex` for 404 responses on its own; saying it here too
    // covers the crawlers that read the tag before they read the status line.
    robots: { index: false, follow: false },
  };
}

export default async function CatchAllNotFound({ params }: { params: Params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  notFound();
}
