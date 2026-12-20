import { getLocale } from "next-intl/server";
import type { SectionContent } from "@/lib/data/pages";
import { localizeDigits, weekDayName } from "@/lib/utils";
import { Reveal } from "@/components/site/primitives";

type Content = SectionContent<"about", "locations">;

/** `SAT–THU · 10:00 – 00:00` / `السبت–الخميس · ١٠:٠٠ – ٠٠:٠٠`. */
function workTime(item: Content["items"][number], locale: string): string {
  const days = [item.dayStart, item.dayEnd].map((d) => weekDayName(d, locale));
  const span = days[0] === days[1] ? days[0] : days.join("–");
  return localizeDigits(`${span} · ${item.opensAt} – ${item.closesAt}`, locale);
}

/** "Where to find us" — written once on About, also shown on Contact. */
export async function Locations({ locations }: { locations: Content }) {
  const locale = await getLocale();

  return (
    <section className="sec-b-md">
      <div className="shell grid gap-[clamp(18px,2.4vw,30px)] [grid-template-columns:repeat(auto-fit,minmax(280px,1fr))]">
        {locations.items.map((loc, i) => (
          <Reveal
            key={i}
            className="rounded-[28px] border-[5px] border-ox bg-red px-6 py-7 text-white sh-8"
          >
            <h3 className="display ink-2 mb-2.5 text-[clamp(28px,3vw,42px)] leading-none text-yolk">
              {loc.city}
            </h3>
            <p className="mb-3 text-[15px] leading-normal font-semibold whitespace-pre-line">
              {loc.address}
            </p>
            <div className="inline-block rounded-full bg-ox px-4 pt-[9px] pb-1.5 text-[12px] font-extrabold tracking-[0.14em] text-yolk">
              {workTime(loc, locale)}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
