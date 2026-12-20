import type { SectionContent } from "@/lib/data/pages";
import { Kicker, Reveal } from "@/components/site/primitives";

/** Hand-placed angles, so the chips read as pinned tags rather than a grid. */
const CITY_TILT = [
  "-rotate-[3deg]",
  "rotate-[2deg]",
  "-rotate-[1.5deg]",
  "rotate-[3deg]",
  "-rotate-[2deg]",
  "rotate-[1.5deg]",
];

export function Coverage({
  coverage,
}: {
  coverage: SectionContent<"home", "coverage">;
}) {
  return (
    <section data-sec="map" className="sec relative overflow-hidden">
      <div className="shell">
        <Reveal className="mb-[clamp(26px,4vw,44px)] text-center">
          <Kicker tone="ink">{coverage.badge}</Kicker>
          <h2 className="display ink-fluid cast-7 mx-auto mt-4 mb-2.5 max-w-[900px] text-[clamp(38px,5.6vw,86px)] leading-[0.9] text-cream2">
            {coverage.title}
          </h2>
          <p className="text-[clamp(15px,1.4vw,19px)] font-semibold whitespace-pre-line text-ox empty:hidden">
            {coverage.subtitle}
          </p>
        </Reveal>

        <div className="relative overflow-hidden rounded-[36px] border-[5px] border-ox bg-yolk p-[clamp(24px,4vw,48px)] sh-10">
          {/* The dashed delivery route, with a rider dot riding its path. */}
          <svg
            viewBox="0 0 1000 300"
            preserveAspectRatio="none"
            aria-hidden
            className="absolute inset-0 size-full opacity-50"
          >
            <path
              d="M40,230 C200,60 340,270 500,140 C660,20 780,250 960,90"
              fill="none"
              stroke="var(--color-ox)"
              strokeWidth="6"
              strokeDasharray="18 16"
              strokeLinecap="round"
            />
          </svg>
          <span aria-hidden className="rider" />

          <ul className="relative flex flex-wrap justify-center gap-3.5 py-[clamp(20px,4vw,44px)]">
            {coverage.destinations.map((city, i) => (
              <li
                key={i}
                className={`rounded-2xl border-4 border-ox bg-cream2 px-5 pt-3 pb-[9px] text-[clamp(12px,1.2vw,15px)] font-extrabold tracking-[0.14em] text-ox sh-4 transition-transform duration-300 hover:scale-[1.06] hover:rotate-0 ${CITY_TILT[i % CITY_TILT.length]}`}
              >
                {city}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
