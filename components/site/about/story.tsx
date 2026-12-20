import { LazyImage } from "@/components/site/lazy-image";
import { getLocale, getTranslations } from "next-intl/server";
import type { SectionContent } from "@/lib/data/pages";
import { localizeDigits } from "@/lib/utils";
import { Reveal } from "@/components/site/primitives";

export async function Story({
  story,
}: {
  story: SectionContent<"about", "story">;
}) {
  const t = await getTranslations("about");
  const locale = await getLocale();

  return (
    <section className="sec-md">
      <div className="shell grid items-center gap-[clamp(20px,3vw,40px)] [grid-template-columns:repeat(auto-fit,minmax(290px,1fr))]">
        <Reveal className="relative">
          <div className="overflow-hidden rounded-[30px] border-[6px] border-ox -rotate-2 sh-14">
            <LazyImage
              src={story.image}
              alt={story.imageAlt}
              width={900}
              height={600}
              sizes="(max-width: 900px) 90vw, 600px"
              // The biggest thing in the first screen on a computer: fetched
              // with the page rather than when it is reached.
              loading="eager"
              className="block aspect-[1.5] w-full object-cover"
            />
          </div>
          <div className="absolute -bottom-[22px] rotate-6 rounded-full border-[5px] border-ox bg-red px-6 pt-3.5 pb-2.5 text-[13px] font-extrabold tracking-[0.16em] text-white sh-5 -end-2.5">
            {t("since", {
              year: localizeDigits(String(story.sinceYear), locale),
            })}
          </div>
        </Reveal>

        <Reveal>
          <h2 className="display ink-3 cast-6 mb-4 text-[clamp(34px,4.6vw,68px)] leading-[0.92] text-red">
            {story.title}
          </h2>
          <div className="grid gap-3.5">
            {story.paragraphs.map((paragraph, i) => (
              <p
                key={i}
                className="text-[clamp(15px,1.4vw,18px)] leading-[1.65] font-medium text-pretty whitespace-pre-line text-body2"
              >
                {paragraph}
              </p>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
