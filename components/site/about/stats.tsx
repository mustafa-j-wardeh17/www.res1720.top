import type { SectionContent } from "@/lib/data/pages";
import { Reveal } from "@/components/site/primitives";

export function Stats({ stats }: { stats: SectionContent<"about", "stats"> }) {
  return (
    <section className="band sec-md border-y-[5px] border-ox bg-ox">
      <div className="shell grid gap-[clamp(16px,2vw,26px)] [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
        {stats.items.map((stat, i) => (
          <Reveal
            key={i}
            className="rounded-[26px] border-[5px] border-cream bg-cream px-4 py-[26px] text-center sh-7 shc-red"
          >
            <div className="display ink-2 text-[clamp(44px,5.4vw,74px)] leading-[0.86] text-red">
              {stat.value}
            </div>
            <div className="mt-2.5 text-[12px] font-extrabold tracking-[0.18em] text-ox">
              {stat.title}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
