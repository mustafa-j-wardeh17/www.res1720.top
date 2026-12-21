"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Product, ProductOption } from "@/lib/types";
import { pickOptions } from "@/lib/product-options";
import { useCart } from "@/lib/store/cart";
import { useUi } from "@/lib/store/ui";
import { cn } from "@/lib/utils";

/**
 * Add-to-bag control.
 *
 * Flips to a confirmed state for 1.4s and raises a toast naming the item, so
 * the feedback reads on both the button and the page — the same double signal
 * the source design used.
 */
export function AddToCart({
  product,
  qty = 1,
  options,
  className,
  tone = "ink",
  compact = false,
}: {
  product: Product;
  qty?: number;
  /** Chosen options; left out, the product is added with its defaults. */
  options?: ProductOption[];
  className?: string;
  tone?: "ink" | "yolk";
  /** Full width and smaller below 640px, for a card that shares its row. */
  compact?: boolean;
}) {
  const t = useTranslations("menu");
  const locale = useLocale();
  const add = useCart((s) => s.add);
  const pushToast = useUi((s) => s.pushToast);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1400);
    return () => clearTimeout(timer);
  }, [added]);

  const name = product.name[locale === "ar" ? "ar" : "en"];

  return (
    <button
      type="button"
      data-magnet="1"
      onClick={() => {
        add(product, qty, options ?? pickOptions(product));
        setAdded(true);
        pushToast(`${t("added")} · ${name}`);
      }}
      className={cn(
        "btn transition-[background-color,transform] duration-200",
        tone === "ink"
          ? "rounded-full px-[22px] pt-[13px] pb-2.5 text-[12px] tracking-[0.16em]"
          : "btn-sm sh-4 hover:-translate-y-0.5",
        added
          ? "bg-lime text-ox"
          : tone === "ink"
            ? "bg-ox text-cream hover:bg-red"
            : "bg-yolk text-ox",
        compact && [
          "max-sm:w-full max-sm:px-2 max-sm:pt-[9px] max-sm:pb-1.5 max-sm:text-[11px] max-sm:tracking-[0.08em]",
          // Only the yolk button has an outline to slim down.
          tone === "yolk" && "max-sm:border-[3px]",
        ],
        className,
      )}
    >
      {added ? t("added") : t("add")}
    </button>
  );
}
