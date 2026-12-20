"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/utils";
import { countOf, useCart } from "@/lib/store/cart";
import { useCartLines } from "./menu-provider";

/** Live item count. Renders 0 until the persisted cart hydrates, so SSR matches. */
export function useCartCount(): number {
  return countOf(useCartLines());
}

/** Desktop header cart trigger. */
export function CartButton() {
  const t = useTranslations();
  const locale = useLocale();
  const count = useCartCount();
  const setOpen = useCart((s) => s.setOpen);

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      data-magnet="1"
      aria-label={t("nav.openCart")}
      className="inline-flex items-center gap-[10px] rounded-full border-4 border-ox bg-ox px-5 pt-[11px] pb-2 text-[13px] font-extrabold tracking-[0.14em] text-cream sh-4 shc-red transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:bg-red hover:text-cream hover:shadow-[4px_5px_0_var(--color-ox)]"
    >
      {t("cart.title")}
      <span className="grid h-[26px] min-w-[26px] place-items-center rounded-full border-2 border-ox bg-yolk px-1.5 text-[13px] font-extrabold text-ox">
        {formatNumber(count, locale)}
      </span>
    </button>
  );
}
