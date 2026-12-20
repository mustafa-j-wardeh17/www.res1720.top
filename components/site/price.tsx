"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatAgorot, toAgorot } from "@/lib/money";
import { salePrice } from "@/lib/pricing";
import { cn, formatNumber } from "@/lib/utils";
import { useSalePercent } from "./menu-provider";

/**
 * A product's price, in ₪ as the menu stores it. On sale, the sale price with
 * the old one struck through beside it, and how much is off.
 */
export function Price({
  productId,
  amount,
  className,
  wasClassName,
  badge = false,
}: {
  productId: string;
  /** ₪ */
  amount: number;
  className?: string;
  wasClassName?: string;
  /** Show "−15%" too. */
  badge?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("menu");
  const percent = useSalePercent(productId);
  const full = toAgorot(amount);
  if (percent === 0) {
    return <span className={className}>{formatAgorot(full, locale)}</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={className}>
        <span className="sr-only">{t("salePrice")} </span>
        {formatAgorot(salePrice(full, percent), locale)}
      </span>
      <s
        className={cn(
          "text-[0.55em] font-extrabold text-mut decoration-red decoration-2",
          wasClassName,
        )}
      >
        <span className="sr-only">{t("wasPrice")} </span>
        {formatAgorot(full, locale)}
      </s>
      {badge && (
        <span className="rounded-full bg-red px-2 pt-[3px] pb-px text-[11px] font-extrabold tracking-[0.06em] text-white">
          {t("off", { n: formatNumber(percent, locale) })}
        </span>
      )}
    </span>
  );
}
