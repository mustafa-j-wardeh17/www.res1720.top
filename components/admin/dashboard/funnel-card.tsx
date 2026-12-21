"use client";

import { useLocale, useTranslations } from "next-intl";
import type { FunnelView } from "@/lib/funnel";
import { formatNumber, localizeDigits } from "@/lib/utils";
import { MeterTrack } from "@/components/admin/ui";

/**
 * The way to an order over the last days: visits, a look at the menu, the
 * bag, the checkout, the order. Each step with how many of the step before
 * made it, which is where to look when sales are slow. Site-wide counts with
 * nothing about anyone in them (lib/funnel.ts).
 */
export function FunnelCard({ funnel }: { funnel: FunnelView }) {
  const t = useTranslations("admin.funnel");
  const locale = useLocale();
  const top = Math.max(1, funnel.steps[0]?.count ?? 0);

  return (
    <div className="adm-panel sh-7">
      <div className="border-b-4 border-ox bg-cream px-5 py-[18px]">
        <div className="display text-[26px] leading-none text-ox">{t("title")}</div>
        <div className="mt-[5px] text-[12.5px] font-semibold text-body">
          {t("sub", { n: formatNumber(funnel.days, locale) })}
        </div>
      </div>
      <ol className="grid gap-3.5 px-5 pt-4 pb-5">
        {funnel.steps.map(({ step, count }, i) => {
          const before = i > 0 ? funnel.steps[i - 1].count : null;
          const rate = before ? Math.round((count / before) * 100) : null;
          return (
            <li key={step} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[12px] font-extrabold tracking-[0.14em] text-ox uppercase">
                  {t(`steps.${step}`)}
                </span>
                <span className="flex items-baseline gap-2.5">
                  {rate !== null && (
                    <span className="text-[11.5px] font-bold text-body">
                      {localizeDigits(t("rate", { n: rate }), locale)}
                    </span>
                  )}
                  <span className="display text-[22px] leading-none text-ox">
                    {formatNumber(count, locale)}
                  </span>
                </span>
              </div>
              <MeterTrack
                percent={Math.min(100, (count / top) * 100)}
                barClassName={step === "order" ? "bg-red" : "bg-grass"}
              />
            </li>
          );
        })}
      </ol>
      <p className="border-t-2 border-dashed border-ox/22 px-5 pt-3 pb-4 text-[12px] font-semibold text-body">
        {t("note")}
      </p>
    </div>
  );
}
