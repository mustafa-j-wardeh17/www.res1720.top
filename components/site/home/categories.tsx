import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getMenu } from "@/lib/data/menu";
import type { BadgeTone } from "@/lib/generated/prisma/enums";
import { BADGE_TONE } from "@/lib/badges";
import { cn, formatNumber, initials } from "@/lib/utils";
import { Kicker, Reveal } from "@/components/site/primitives";
import { LazyImage } from "@/components/site/lazy-image";

/** The tiles take the brand's colours in turn. Ink would hide its outline. */
const TONES: BadgeTone[] = ["yolk", "amber", "lime", "red", "grass", "white"];

/**
 * "Shop by category": a tile per live category, straight into the menu on
 * that category (/menu?cat=…). The first thing under the hero, because the
 * home page is where most orders start.
 *
 * On a phone the tiles are a swipeable row out to the window's edges; from
 * the desktop width they sit in one grid.
 */
export async function Categories() {
  const [locale, t, { categories, products }] = await Promise.all([
    getLocale(),
    getTranslations("home.cats"),
    getMenu(),
  ]);
  // One category is the whole menu: the hero's button already goes there.
  if (categories.length < 2) return null;

  const lang = locale === "ar" ? "ar" : "en";
  const counts = new Map<string, number>();
  for (const { cat } of products) counts.set(cat, (counts.get(cat) ?? 0) + 1);

  return (
    <section data-sec="categories" aria-labelledby="cats-heading" className="sec-sm relative">
      <div className="shell">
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

        <Reveal>
          <ul className="scrollbar-none -mx-(--shell-pad) flex snap-x snap-mandatory scroll-px-(--shell-pad) gap-3 overflow-x-auto px-(--shell-pad) pt-2 pb-4 dt:mx-0 dt:grid dt:grid-cols-[repeat(auto-fit,minmax(140px,1fr))] dt:gap-5 dt:overflow-visible dt:p-0">
            {categories.map(({ slug, name, img }, i) => {
              const tone = TONES[i % TONES.length];
              const count = counts.get(slug) ?? 0;
              return (
                <li
                  key={slug}
                  className="w-[clamp(122px,31vw,168px)] flex-none snap-start dt:w-auto"
                >
                  <Link
                    href={`/menu?cat=${encodeURIComponent(slug)}`}
                    className={cn(
                      "group flex h-full flex-col items-center gap-1.5 rounded-[22px] border-[3px] border-ox px-2 pt-2.5 pb-3 text-center sh-4 transition-transform duration-200 hover:-translate-y-1 hover:-rotate-1 active:translate-y-0.5 dt:gap-2 dt:rounded-[26px] dt:border-4 dt:pb-4",
                      BADGE_TONE[tone],
                    )}
                  >
                    {/* A round cream plate, the picture clipped to it: a
                        cut-out sits on the cream, an ordinary photo fills the
                        circle, and both come out the same size. */}
                    <span className="relative block aspect-square w-full">
                      <span className="absolute inset-[7%] grid place-items-center overflow-hidden rounded-full border-[3px] border-ox bg-cream2">
                        {img ? (
                          <LazyImage
                            src={img}
                            alt=""
                            width={320}
                            height={320}
                            sizes="(max-width: 900px) 34vw, 180px"
                            spinner={false}
                            draggable={false}
                            frameClassName="absolute inset-0"
                            className="size-full object-cover transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
                          />
                        ) : (
                          <span
                            aria-hidden
                            className="display text-[clamp(30px,8vw,46px)] leading-none text-ox opacity-85"
                          >
                            {initials(name[lang])}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="display text-[16px] leading-[1.05] text-balance dt:text-[21px]">
                      {name[lang]}
                    </span>
                    <span className="text-[11px] font-extrabold tracking-[0.12em] uppercase opacity-75">
                      {t("count", { count, n: formatNumber(count, locale) })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
