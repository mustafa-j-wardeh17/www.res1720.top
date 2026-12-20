import { getLocale } from "next-intl/server";
import type { SectionContent } from "@/lib/data/pages";
import { localizeDigits } from "@/lib/utils";
import { Kicker, Reveal, Parallax } from "@/components/site/primitives";

type Craft = SectionContent<"about", "craft">;

/**
 * "How we smash" — the numbered cards.
 *
 * Reused verbatim by the About page with a different card colour, hence the
 * `tone` prop rather than two near-identical sections.
 */
export async function CraftSteps({
  steps,
  tone = "onRed",
}: {
  steps: Craft["steps"];
  tone?: "onRed" | "onCream";
}) {
  const locale = await getLocale();

  const cardTone =
    tone === "onRed"
      ? "bg-cream text-ox"
      : "bg-yolk text-ox";
  const numberTone = tone === "onRed" ? "text-red" : "text-white";

  return (
    <div className="grid gap-[clamp(16px,2vw,24px)] [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
      {steps.map((step, i) => (
        <Reveal
          key={i}
          className={`card-hover card-hover-r relative rounded-[26px] border-[5px] border-ox px-[22px] py-[26px] sh-7 ${cardTone}`}
        >
          <div
            className={`display ink-2 text-[58px] leading-[0.8] ${numberTone}`}
          >
            {localizeDigits(String(i + 1).padStart(2, "0"), locale)}
          </div>
          <h3 className="display mt-3 mb-2 text-[26px] leading-none text-ox">
            {step.title}
          </h3>
          <p className="text-[14px] leading-normal font-medium whitespace-pre-line text-body">
            {step.description}
          </p>
        </Reveal>
      ))}
    </div>
  );
}

/** The full-width red band version that appears on the home page. */
export function CraftSection({ craft }: { craft: Craft }) {
  return (
    <section
      data-sec="craft"
      className="band band-ruled sec relative overflow-hidden border-y-[5px] border-ox bg-red"
    >
      <Parallax
        depth={0.4}
        className="absolute -top-10 size-[220px] rounded-full bg-amber opacity-40 -start-10"
      />
      <div className="shell relative">
        <Reveal className="mb-[clamp(28px,4vw,54px)] text-center">
          <Kicker tone="yolk" tilt="right">
            {craft.badge}
          </Kicker>
          <h2 className="display ink-fluid cast-8 mt-4 text-[clamp(46px,8vw,124px)] leading-[0.85] text-yolk">
            {craft.title}
          </h2>
        </Reveal>
        <CraftSteps steps={craft.steps} tone="onRed" />
      </div>
    </section>
  );
}
