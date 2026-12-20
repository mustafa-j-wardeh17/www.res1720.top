import type { SectionContent } from "@/lib/data/pages";
import { Kicker, Parallax } from "@/components/site/primitives";

export function ContactLede({
  lede,
}: {
  lede: SectionContent<"contact", "lede">;
}) {
  return (
    <section data-sec="contact-hero" className="sec-t relative overflow-hidden">
      <Parallax
        depth={0.3}
        className="absolute -top-[14%] size-[38vw] max-h-[500px] max-w-[500px] rounded-full bg-yolk opacity-50 -start-[8%]"
      />
      <div className="shell relative text-center">
        <Kicker tone="red">{lede.badge}</Kicker>
        <h1 className="display ink-fluid-lg cast-9 mt-4 mb-3.5 text-[clamp(42px,8vw,128px)] leading-[0.84] text-cream2">
          {lede.title}
        </h1>
        <p className="mx-auto max-w-[700px] text-[clamp(16px,1.5vw,21px)] leading-[1.55] font-semibold text-pretty whitespace-pre-line text-ox empty:hidden">
          {lede.subtitle}
        </p>
      </div>
    </section>
  );
}
