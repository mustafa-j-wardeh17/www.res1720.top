import Image from "next/image";
import { cn } from "@/lib/utils";
import type { SectionContent } from "@/lib/data/pages";
import { ContentLink } from "@/components/site/content-link";
import { Kicker, WaveDivider, Parallax } from "@/components/site/primitives";

/** First link is the loud one; any after it take the quiet style. */
const LINK_TONE = [
  "bg-red text-white btn-tilt-l hover:bg-ox hover:text-cream",
  "bg-cream2 text-ox btn-tilt-r hover:bg-yolk",
];

export function Hero({
  hero,
  wave,
}: {
  hero: SectionContent<"home", "hero">;
  /** The scalloped edge is the top of the dark ticker band below; without that
      band it would be a strip of ink floating on cream. */
  wave: boolean;
}) {
  return (
    <section
      data-sec="hero"
      className="relative overflow-x-clip pt-[clamp(8px,2vw,26px)]"
    >
      <Parallax
        depth={0.25}
        className="absolute top-[6%] -left-[6%] size-[46vw] max-h-[620px] max-w-[620px] rounded-full bg-yolk opacity-50 blur-[2px]"
      />
      <Parallax
        depth={0.5}
        className="absolute -right-[8%] bottom-[10%] size-[34vw] max-h-[460px] max-w-[460px] rounded-full bg-amber opacity-35"
      />

      <div className="shell relative flex flex-col items-center justify-center gap-[clamp(16px,2.6vw,30px)] pb-[clamp(28px,4.5vw,54px)] dt:min-h-[calc(100svh-96px)]">
        {/* ── Eyebrow ── */}
        {hero.eyebrow && (
          <div className="hero-in">
            <Kicker
              tone="inkCream"
              className="flex flex-wrap items-center justify-center gap-3 px-[22px] text-[clamp(10.5px,1.1vw,13px)] sh-4 shc-red"
            >
              {hero.eyebrow}
            </Kicker>
          </div>
        )}

        {/* ── The poster ── */}
        <div className="hero-stage">
          {hero.posterOne && (
            <div className="hero-in absolute top-0 z-[5] -start-[2%] [animation-delay:0.5s] dt:start-0">
              <span className="hero-sticker bg-yolk text-ox sh-5 -rotate-[8deg] rtl:rotate-[8deg]">
                {hero.posterOne}
              </span>
            </div>
          )}
          {hero.posterTwo && (
            <div className="hero-in absolute top-[10px] z-[5] -end-[2%] [animation-delay:0.58s] dt:top-[clamp(30px,5vw,64px)] dt:end-0">
              <span className="hero-sticker bg-red text-white sh-5 rotate-[8deg] rtl:-rotate-[8deg]">
                {hero.posterTwo}
              </span>
            </div>
          )}

          <div className="hero-frame">
            <h1 className="display hero-title hero-rise ink-hero cast-hero relative z-[1] text-center text-red [animation-delay:0.08s]">
              <span className="block">{hero.titleLineOne}</span>
              <span aria-hidden className="hero-seam" />
              <span className="block">{hero.titleLineTwo}</span>
            </h1>
            <div className="hero-shot z-[3]">
              <div className="hero-drop [animation-delay:0.2s]">
                <Image
                  src={hero.image}
                  alt={hero.imageAlt}
                  width={1080}
                  height={856}
                  preload
                  // The page's largest paint: fetched first, before scripts.
                  fetchPriority="high"
                  loading="eager"
                  sizes="(max-width: 660px) 66vw, 430px"
                  className="hero-img animate-bob"
                />
              </div>
            </div>

            {hero.word && (
              <div className="hero-word hero-in z-[4] [animation-delay:0.44s]">
                <span className="display ink-fluid cast-6 inline-block -rotate-2 text-[clamp(30px,4.8vw,56px)] text-yolk">
                  {hero.word}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Any of the three may be left empty: gone on a phone, its column kept
            on a desktop so that the buttons stay in the middle. */}
        <div className="grid w-full items-start gap-[clamp(16px,2.6vw,30px)] dt:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] dt:items-center">
          <p className="hero-in order-2 mx-auto max-w-[34ch] text-center text-[clamp(14px,1.32vw,17px)] leading-[1.55] font-medium text-pretty whitespace-pre-line text-body2 max-dt:empty:hidden [animation-delay:0.34s] dt:order-1 dt:mx-0 dt:text-start">
            {hero.subtitle}
          </p>

          <div className="hero-in order-1 flex flex-wrap justify-center gap-3.5 max-dt:empty:hidden [animation-delay:0.26s] dt:order-2">
            {hero.links.map((link, i) => (
              <ContentLink
                key={i}
                href={link.href}
                data-magnet="1"
                className={cn("btn btn-xl sh-6", LINK_TONE[i] ?? LINK_TONE[1])}
              >
                {link.label}
              </ContentLink>
            ))}
          </div>

          <p className="hero-in order-3 mx-auto max-w-[34ch] text-center text-[clamp(14px,1.32vw,17px)] leading-[1.55] font-medium text-pretty whitespace-pre-line text-body2 max-dt:empty:hidden [animation-delay:0.4s] dt:me-0 dt:ms-auto dt:text-end">
            {hero.secondarySubtitle}
          </p>
        </div>
      </div>

      {wave && <WaveDivider />}
    </section>
  );
}
