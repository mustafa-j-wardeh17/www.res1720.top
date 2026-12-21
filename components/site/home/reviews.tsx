import { getLocale, getTranslations } from "next-intl/server";
import type { SectionContent } from "@/lib/data/pages";
import { formatNumber } from "@/lib/utils";
import { Kicker, Reveal } from "@/components/site/primitives";
import { Carousel } from "@/components/site/carousel";

const MAX_STARS = 5;

export async function Reviews({
  reviews,
}: {
  reviews: SectionContent<"home", "reviews">;
}) {
  const t = await getTranslations("home.revs");
  const locale = await getLocale();

  return (
    <section data-sec="revs" className="band sec bg-ox">
      <div className="shell overflow-x-clip">
        <Reveal className="pb-[clamp(26px,4vw,46px)] text-center">
          <Kicker tone="onDark">{reviews.badge}</Kicker>
          <h2 className="display ink-cream-fluid cast-cream-7 mt-3.5 text-[clamp(40px,6.4vw,100px)] leading-[0.9] text-red">
            {reviews.title}
          </h2>
        </Reveal>

        {/* `dark` flips the controls to a cream outline and a red shadow — the
            ink versions would vanish into the band behind them. */}
        <Carousel label={reviews.title} variant="wide" tone="dark" autoplay={0}>
          {reviews.items.map((review, i) => (
            <figure
              key={i}
              className="flex flex-col gap-3.5 rounded-[22px] border-4 border-cream bg-cream2 p-5 sh-card shc-red sm:rounded-[26px] sm:border-[5px] sm:p-6"
            >
              <div
                role="img"
                aria-label={t("rating", {
                  value: formatNumber(review.rating, locale),
                })}
                className="display text-[26px] tracking-[0.1em] text-amber"
              >
                {"★".repeat(review.rating)}
                <span className="text-ox/20">
                  {"★".repeat(Math.max(0, MAX_STARS - review.rating))}
                </span>
              </div>
              <blockquote className="text-[clamp(15px,1.4vw,18px)] leading-normal font-semibold text-pretty whitespace-pre-line text-ox">
                {review.comment}
              </blockquote>
              <figcaption className="mt-auto flex items-center gap-3 border-t-[3px] border-dashed border-ox/30 pt-3">
                <span
                  aria-hidden
                  className="grid size-[38px] flex-none place-items-center rounded-full border-[3px] border-ox bg-red text-[17px] font-extrabold text-white"
                >
                  {Array.from(review.owner)[0]}
                </span>
                <span className="text-[13px] font-extrabold tracking-[0.12em] text-ox">
                  {review.owner}
                </span>
              </figcaption>
            </figure>
          ))}
        </Carousel>
      </div>
    </section>
  );
}
