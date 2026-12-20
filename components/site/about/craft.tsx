import type { SectionContent } from "@/lib/data/pages";
import { Kicker, Reveal } from "@/components/site/primitives";
import { CraftSteps } from "@/components/site/home/craft";

/** The same craft the home page shows on red, re-told on cream. */
export function AboutCraft({
  craft,
}: {
  craft: SectionContent<"about", "craft">;
}) {
  return (
    <section className="sec-md">
      <div className="shell">
        <Reveal className="mb-[clamp(24px,3vw,44px)] text-center">
          <Kicker tone="red">{craft.badge}</Kicker>
          <h2 className="display ink-fluid cast-7 mt-4 text-[clamp(38px,5.6vw,88px)] leading-[0.9] text-cream2">
            {craft.title}
          </h2>
          <p className="mx-auto mt-3 max-w-[620px] text-[clamp(15px,1.4vw,18px)] font-semibold whitespace-pre-line text-ox empty:hidden">
            {craft.subtitle}
          </p>
        </Reveal>
        <CraftSteps steps={craft.steps} tone="onCream" />
      </div>
    </section>
  );
}
