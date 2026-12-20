import { getLocale } from "next-intl/server";
import type { SectionContent } from "@/lib/data/pages";
import { formatNumber } from "@/lib/utils";
import { Reveal } from "@/components/site/primitives";

export async function ResponseTimes({
  responseTimes,
}: {
  responseTimes: SectionContent<"contact", "responseTimes">;
}) {
  const locale = await getLocale();

  return (
    <Reveal className="rounded-[30px] border-[5px] border-ox bg-cream2 p-[clamp(22px,2.6vw,32px)] sh-9">
      {/* Ink, not red: red at 12px on cream is 4:1, under AA. */}
      <h2 className="text-[12px] font-extrabold tracking-[0.22em] text-ox">
        {responseTimes.title}
      </h2>
      <ul className="mt-3.5 grid gap-2.5">
        {responseTimes.items.map((item, i) => (
          <li
            key={i}
            className="flex items-start gap-2.5 border-b-2 border-dashed border-ox/25 pb-2.5"
          >
            <span
              aria-hidden
              className="mt-[3px] grid size-[22px] flex-none place-items-center rounded-full border-[3px] border-ox bg-yolk text-[11px] font-extrabold text-ox"
            >
              {formatNumber(i + 1, locale)}
            </span>
            <span className="text-[14.5px] leading-[1.45] font-semibold text-body2">
              {item}
            </span>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
