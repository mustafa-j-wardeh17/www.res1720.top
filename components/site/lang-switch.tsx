"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Language toggle.
 *
 * A real anchor to the same route under the other locale — right-clickable,
 * shareable, and needing no client state. `usePathname` from i18n/navigation
 * returns the path *without* the locale prefix, which is what we re-prefix.
 */
export function LangSwitch({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("nav");
  const other = locale === "ar" ? "en" : "ar";

  return (
    <a
      href={`/${other}${pathname === "/" ? "" : pathname}`}
      hrefLang={other}
      lang={other}
      aria-label={t("switchLangLabel")}
      data-magnet="1"
      className={cn(
        "inline-flex items-center rounded-full border-ox bg-cream2 font-extrabold tracking-[0.14em] text-ox transition-[background-color,transform] duration-200",
        compact
          ? "border-[3px] px-3.5 pt-[9px] pb-1.5 text-[12px] sh-3"
          : "gap-[7px] border-4 px-[17px] pt-[11px] pb-2 text-[13px] sh-4 hover:-translate-y-0.5 hover:bg-yolk",
        className,
      )}
    >
      {!compact && <span className="size-[9px] rounded-full bg-red" />}
      {t("switchLang")}
    </a>
  );
}
