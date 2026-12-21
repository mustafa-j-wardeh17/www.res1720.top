import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getMenu } from "@/lib/data/menu";
import type { BadgeTone } from "@/lib/generated/prisma/enums";
import { BADGE_TONE } from "@/lib/badges";
import { cn, formatNumber, initials } from "@/lib/utils";
import { Kicker, Reveal } from "@/components/site/primitives";
import { LazyImage } from "@/components/site/lazy-image";
import { Carousel } from "@/components/site/carousel";
import { OrderStatus } from "@/components/site/order-status";
import { OrderAgain } from "@/components/site/order-again";
import { getOrdering } from "@/lib/data/ordering";

/** The tiles take the brand's colours in turn. Ink would hide its outline. */
const TONES: BadgeTone[] = ["yolk", "amber", "lime", "red", "grass", "white"];

/**
 * "Shop by category": a tile per live category, straight into the menu on
 * that category (/menu?cat=…). The first thing under the hero, because the
 * home page is where most orders start.
 *
 * A carousel like the home page's others: whole tiles a page at a time,
 * with the same arrows and dots under it.
 */
export async function Categories() {
  const locale = await getLocale();
  const [t, { categories, products }, ordering] = await Promise.all([
    getTranslations("home.cats"),
    getMenu(),
    getOrdering(locale),
  ]);
  // One category is the whole menu: the hero's button already goes there.
  if (categories.length < 2) return null;

  const lang = locale === "ar" ? "ar" : "en";
  const counts = new Map<string, number>();
  for (const { cat } of products) counts.set(cat, (counts.get(cat) ?? 0) + 1);

  return (
    <section data-sec="categories" aria-labelledby="cats-heading" className="sec-sm relative">
      <div className="shell">
        {/* Can I order now, and how long will it take? First of all. */}
        <OrderStatus ordering={ordering} className="mb-[clamp(18px,2.6vw,30px)]" />

        <Reveal className="mb-[clamp(18px,3vw,36px)] flex items-end justify-between gap-x-4 gap-y-4">
          <div className="min-w-0">
            <Kicker tone="red">{t("kicker")}</Kicker>
            <h2
              id="cats-heading"
              className="display ink-fluid cast-8 mt-3 text-[clamp(32px,6vw,92px)] leading-[0.9] text-balance text-yolk sm:mt-4"
            >
              {t("title")}
            </h2>
          </div>
          <Link
            href="/menu"
            data-magnet="1"
            className="btn btn-md btn-lift flex-none bg-ox text-cream sh-5 shc-red hover:bg-red hover:text-white max-sm:px-4 max-sm:pt-[11px] max-sm:pb-2 max-sm:text-[11px] max-sm:tracking-[0.1em] max-sm:shadow-[3px_4px_0_var(--color-red)]"
          >
            <span>
              {t("all")}{" "}
              <span aria-hidden className="inline-block rtl:-scale-x-100">
                →
              </span>
            </span>
          </Link>
        </Reveal>

        {/* Someone who has ordered from this phone before: the same again. */}
        <OrderAgain className="mb-[clamp(18px,2.6vw,28px)]" />

        <Reveal>
          <Carousel label={t("title")} variant="tiles">
            {categories.map(({ slug, name, img }, i) => {
              const tone = TONES[i % TONES.length];
              const count = counts.get(slug) ?? 0;
              return (
                <Link
                  key={slug}
                  href={`/menu?cat=${encodeURIComponent(slug)}`}
                  draggable={false}
                  className={cn(
                    "group flex flex-col items-center gap-1.5 rounded-[22px] border-[3px] border-ox px-2.5 pt-3 pb-3.5 text-center sh-card transition-transform duration-200 active:translate-y-0.5 sm:gap-2 sm:rounded-[26px] sm:border-4 sm:px-3 sm:pt-3.5 sm:pb-4 dt:rounded-[30px] dt:px-4 dt:pt-4 dt:pb-5 dt:hover:-translate-y-1.5",
                    BADGE_TONE[tone],
                  )}
                >
                  {/* A round cream plate, the picture clipped to it: a cut-out
                      sits on the cream, an ordinary photo fills the circle,
                      and both come out the same size. */}
                  <span className="relative block aspect-square w-full">
                    <span className="absolute inset-[3%] grid place-items-center overflow-hidden rounded-full border-[3px] border-ox bg-cream2 sm:border-4">
                      {img ? (
                        <LazyImage
                          src={img}
                          alt=""
                          width={320}
                          height={320}
                          sizes="(max-width: 560px) 44vw, (max-width: 820px) 30vw, (max-width: 1024px) 23vw, 240px"
                          spinner={false}
                          draggable={false}
                          frameClassName="absolute inset-0"
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-110"
                        />
                      ) : (
                        <span
                          aria-hidden
                          className="display text-[clamp(34px,9vw,56px)] leading-none text-ox opacity-85"
                        >
                          {initials(name[lang])}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="display flex min-h-[2.1em] flex-1 items-center text-[18px] leading-[1.05] text-balance sm:text-[20px] dt:text-[clamp(20px,1.9vw,26px)]">
                    {name[lang]}
                  </span>
                  <span className="text-[11px] font-extrabold tracking-[0.12em] uppercase sm:text-[12px]">
                    {t("count", { count, n: formatNumber(count, locale) })}
                  </span>
                </Link>
              );
            })}
          </Carousel>
        </Reveal>
      </div>
    </section>
  );
}
