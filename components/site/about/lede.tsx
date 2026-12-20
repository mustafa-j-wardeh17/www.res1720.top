import type { SectionContent } from "@/lib/data/pages";
import { Kicker, Parallax } from "@/components/site/primitives";

export function AboutLede({ lede }: { lede: SectionContent<"about", "lede"> }) {
  return (
    <section data-sec="about-hero" className="sec-t relative overflow-hidden">
      <Parallax
        depth={0.3}
        className="absolute -top-[10%] size-[40vw] max-h-[520px] max-w-[520px] rounded-full bg-yolk opacity-50 -end-[10%]"
      />
      <div className="shell relative text-center">
        <Kicker tone="ink">{lede.badge}</Kicker>
        <h1 className="display ink-fluid-lg cast-10 mt-4 mb-3.5 text-[clamp(46px,9vw,150px)] leading-[0.82] text-cream2">
          {lede.title}
        </h1>
        <p className="mx-auto max-w-[720px] text-[clamp(16px,1.5vw,21px)] leading-[1.55] font-semibold text-pretty whitespace-pre-line text-ox empty:hidden">
          {lede.subtitle}
        </p>
      </div>
    </section>
  );
}
