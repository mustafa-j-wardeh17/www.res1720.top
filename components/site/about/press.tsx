import type { SectionContent } from "@/lib/data/pages";

/** Hand-placed angles, so the names read as pinned clippings. */
const PRESS_TILT = [
  "-rotate-[2deg]",
  "rotate-[1.5deg]",
  "-rotate-[1deg]",
  "rotate-[2deg]",
];

export function Press({ press }: { press: SectionContent<"about", "press"> }) {
  return (
    <section className="sec-b">
      <div className="shell text-center">
        <h2 className="display mb-[26px] text-[clamp(30px,4vw,58px)] leading-none text-ox">
          {press.title}
        </h2>
        <ul className="flex flex-wrap justify-center gap-3.5">
          {press.items.map((name, i) => (
            <li
              key={i}
              className={`rounded-[18px] border-4 border-dashed border-ox bg-cream2 px-[22px] py-4 text-[clamp(12px,1.2vw,14px)] font-extrabold tracking-[0.14em] text-ox ${PRESS_TILT[i % PRESS_TILT.length]}`}
            >
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
