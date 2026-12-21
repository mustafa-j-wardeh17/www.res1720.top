"use client";

import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { countOf, useCart } from "@/lib/store/cart";
import { formatAgorot, toAgorot } from "@/lib/money";
import { salePrice } from "@/lib/pricing";
import { cn, formatNumber } from "@/lib/utils";
import { ArrowIcon } from "@/components/ui/icons";
import { useCartLines, useSale } from "./menu-provider";

/**
 * "View order · 3 items · ₪142", there whenever the bag has something in it:
 * the shortest way from browsing to the checkout. A full-width bar above the
 * tab bar on a phone, a pill in the corner on a desktop. Not on the checkout
 * or an order's own page, where it would only point at itself.
 *
 * While it shows on a phone it sets `data-cartbar` on <html>, which grows
 * `--tabbar-h` (app/globals.css) so the footer and the toast make room.
 */
export function CartBar() {
  const t = useTranslations("cart");
  const locale = useLocale();
  const pathname = usePathname();
  const lines = useCartLines();
  const sale = useSale();
  const drawerOpen = useCart((s) => s.open);
  const setOpen = useCart((s) => s.setOpen);

  const count = countOf(lines);
  const total = lines.reduce(
    (sum, line) =>
      sum + salePrice(toAgorot(line.unitPrice), sale[line.product.id] ?? 0) * line.qty,
    0,
  );
  const here = pathname.startsWith("/checkout") || pathname.startsWith("/order");
  const shown = count > 0 && !here;

  useEffect(() => {
    const root = document.documentElement;
    if (shown) root.dataset.cartbar = "";
    else delete root.dataset.cartbar;
    return () => {
      delete root.dataset.cartbar;
    };
  }, [shown]);

  if (!shown) return null;

  return (
    <div
      className={cn(
        "cartbar pointer-events-none fixed inset-x-0 z-[940] px-3 transition-[opacity,transform] duration-300 dt:inset-x-auto dt:end-6 dt:bottom-6 dt:px-0",
        drawerOpen && "translate-y-4 opacity-0",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${t("view")} — ${formatNumber(count, locale)} ${t("items")}, ${formatAgorot(total, locale)}`}
        className="pointer-events-auto mx-auto flex h-[54px] w-full max-w-[520px] animate-[pop_0.3s_ease_both] items-center gap-3 rounded-full border-4 border-ox bg-red ps-2 pe-5 text-white shadow-[0_5px_0_var(--color-ox),0_14px_26px_rgb(76_0_22/0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 dt:w-auto dt:min-w-[300px]"
      >
        <span className="grid h-9 min-w-9 place-items-center rounded-full border-[3px] border-ox bg-yolk px-1.5 pt-0.5 text-[15px] font-extrabold text-ox">
          {formatNumber(count, locale)}
        </span>
        <span className="flex-1 pt-0.5 text-start text-[13px] font-extrabold tracking-[0.14em] uppercase">
          {t("view")}
        </span>
        <span className="display pt-0.5 text-[20px] leading-none">{formatAgorot(total, locale)}</span>
        <ArrowIcon className="size-4 flex-none rtl:-scale-x-100" />
      </button>
    </div>
  );
}
