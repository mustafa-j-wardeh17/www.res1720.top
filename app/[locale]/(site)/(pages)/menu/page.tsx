import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getMenu } from "@/lib/data/menu";
import { getPageContent } from "@/lib/data/pages";
import { getOrdering } from "@/lib/data/ordering";
import { OrderStatus } from "@/components/site/order-status";
import { pageMetadata } from "@/lib/seo";
import { Kicker } from "@/components/site/primitives";
import { MenuBrowser } from "@/components/site/menu/menu-browser";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, path: "/menu", page: "menu" });
}

export default async function MenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // From the home page's sections. Typed in by people too: only a slug passes.
  // The home page's category tiles do the same with `cat`.
  const { badge, cat } = await searchParams;
  const slug = (value: unknown) =>
    typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
      ? value
      : "";
  const onlyBadge = slug(badge);
  const onlyCat = slug(cat);

  const [{ hero }, menu, ordering] = await Promise.all([
    getPageContent("menu", locale),
    getMenu(),
    getOrdering(locale),
  ]);

  return (
    <>
      {/* Hero */}
      {hero && (
        <section className="sec-t">
          <div className="shell text-center">
            <Kicker tone="red">{hero.badge}</Kicker>
            <h1 className="display ink-fluid-lg cast-9 mt-4 mb-2 text-[clamp(46px,8vw,124px)] leading-[0.85] text-red">
              {hero.title}
            </h1>
            <p className="mx-auto max-w-[620px] text-[clamp(15px,1.4vw,19px)] font-semibold whitespace-pre-line text-ox empty:hidden">
              {hero.subtitle}
            </p>
            <OrderStatus ordering={ordering} className="mt-5 justify-center" />
          </div>
        </section>
      )}
      {!hero && (
        <div className="shell pt-6">
          <OrderStatus ordering={ordering} />
        </div>
      )}

      <MenuBrowser
        // A new badge or category in the address starts the browser afresh.
        key={`${onlyBadge}/${onlyCat}`}
        menu={menu}
        searchPlaceholder={hero?.searchPlaceholder}
        badge={onlyBadge}
        category={onlyCat}
      />
    </>
  );
}
