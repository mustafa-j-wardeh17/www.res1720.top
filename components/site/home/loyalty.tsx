import type { SectionContent } from "@/lib/data/pages";
import { ContentLink } from "@/components/site/content-link";
import { Kicker, Reveal } from "@/components/site/primitives";

/** The amber offer band. */
export function Loyalty({
  loyalty,
}: {
  loyalty: SectionContent<"home", "loyalty">;
}) {
  return (
    <section className="band band-ruled sec-sm border-y-[5px] border-ox bg-amber">
      <div className="shell grid items-center gap-[26px] [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
        <Reveal>
          <Kicker tone="ink">{loyalty.badge}</Kicker>
          <h2 className="display ink-3 cast-6 mt-4 mb-2.5 text-[clamp(34px,4.6vw,66px)] leading-[0.94] text-white">
            {loyalty.title}
          </h2>
          <p className="text-[clamp(15px,1.4vw,18px)] font-semibold whitespace-pre-line text-ox empty:hidden">
            {loyalty.subtitle}
          </p>
        </Reveal>
        {loyalty.link && (
          <Reveal className="flex flex-wrap justify-end gap-3.5">
            <ContentLink
              href={loyalty.link.href}
              data-magnet="1"
              className="btn btn-xl bg-ox text-cream sh-6 shc-white btn-tilt-l hover:bg-red hover:text-white"
            >
              {loyalty.link.label}
            </ContentLink>
          </Reveal>
        )}
      </div>
    </section>
  );
}
