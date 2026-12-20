import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getPageContent } from "@/lib/data/pages";
import { formatMonth, formatNumber } from "@/lib/utils";
import { Kicker, Reveal } from "@/components/site/primitives";

/**
 * Terms and Privacy share one layout — only the copy and the cross-link differ,
 * so they are one component rather than two near-identical pages.
 */
export async function LegalPage({ doc }: { doc: "terms" | "privacy" }) {
  const t = await getTranslations("legal");
  const locale = await getLocale();
  const { hero, articles } = await getPageContent(doc, locale);
  const other = doc === "terms" ? "/privacy" : "/terms";

  return (
    <section className="sec-t sec-b">
      <div className="shell">
        <div className="shell-prose">
          {hero && (
            <header className="mb-[clamp(30px,4vw,54px)] text-center">
              <Kicker tone="ink">{hero.badge}</Kicker>
              <h1 className="display ink-fluid cast-8 mt-4 mb-2.5 text-[clamp(40px,7vw,110px)] leading-[0.86] text-cream2">
                {hero.title}
              </h1>
              {hero.revisedOn && (
                <p className="text-[13px] font-bold tracking-[0.16em] text-ox opacity-70">
                  {t("updated", { date: formatMonth(hero.revisedOn, locale) })}
                </p>
              )}
            </header>
          )}

          {articles && (
            <div className="grid gap-4">
              {articles.items.map((article, i) => (
                <Reveal
                  key={i}
                  className="rounded-[26px] border-[5px] border-ox bg-cream2 p-[clamp(20px,2.6vw,32px)] sh-7"
                >
                  <h2 className="display mb-2.5 text-[clamp(24px,2.6vw,36px)] leading-[1.05] text-red">
                    {`${formatNumber(i + 1, locale)}. ${article.title}`}
                  </h2>
                  <p className="text-[clamp(14.5px,1.35vw,17px)] leading-[1.7] font-medium text-pretty whitespace-pre-line text-body2">
                    {article.description}
                  </p>
                </Reveal>
              ))}
            </div>
          )}

          <div className="mt-[26px] text-center">
            <Link
              href={other}
              data-magnet="1"
              className="btn btn-md bg-yolk text-ox sh-5 btn-lift hover:bg-red hover:text-white"
            >
              <span>
                {t(`${doc}.goOther`)}{" "}
                <span aria-hidden className="inline-block rtl:-scale-x-100">
                  →
                </span>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
