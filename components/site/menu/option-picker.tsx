"use client";

import { useLocale } from "next-intl";
import type { Product, ProductOption } from "@/lib/types";
import { unitPrice } from "@/lib/product-options";
import { cn } from "@/lib/utils";
import { Price } from "@/components/site/price";

/**
 * The option groups on a menu card, e.g. beef weight.
 *
 * Each pill shows what the item would cost with that option, so the customer
 * compares prices without having to tap through them. Native radios underneath
 * give arrow-key navigation and the right announcement for free.
 */
export function OptionPicker({
  product,
  picked,
  onPick,
  size = "card",
}: {
  product: Product;
  /** `card` shrinks below 640px, where cards run two to a row; `lg` is the
      product sheet's, full size everywhere. */
  size?: "card" | "lg";
  /** One option per group, in group order. */
  picked: ProductOption[];
  onPick: (next: ProductOption[]) => void;
}) {
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const lg = size === "lg";

  return product.optionGroups?.map((group, groupIndex) => (
    <fieldset key={group.id} className="min-w-0">
      <legend className={cn("font-extrabold tracking-[0.1em] text-ox", lg ? "mb-2 text-[12px]" : "mb-1 text-[11px] sm:mb-1.5 sm:text-[12px]")}>
        {group.name[lang]}
      </legend>
      <div className={cn("flex flex-wrap", lg ? "gap-2" : "gap-1 sm:gap-1.5")}>
        {group.options.map((option) => {
          const on = picked[groupIndex].id === option.id;
          const next = picked.map((p, i) => (i === groupIndex ? option : p));

          return (
            <label
              key={option.id}
              className={cn(
                "relative min-w-0 cursor-pointer border-ox text-center transition-colors duration-200 has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-red",
                on ? "bg-ox text-cream" : "bg-white text-ox hover:bg-yolk",
                lg
                  ? "min-h-[56px] flex-[1_1_80px] rounded-[16px] border-[3px] px-2 pt-2.5 pb-2"
                  : "flex-[1_1_40px] rounded-[12px] border-2 px-0.5 pt-1.5 pb-1 sm:flex-[1_1_60px] sm:rounded-[14px] sm:border-[3px] sm:px-1 sm:pt-2 sm:pb-1.5",
              )}
            >
              <input
                type="radio"
                name={`${product.id}-${group.id}`}
                value={option.id}
                checked={on}
                onChange={() => onPick(next)}
                className="sr-only"
              />
              <span className={cn("block leading-tight font-extrabold", lg ? "text-[16px]" : "text-[13px] sm:text-[15px]")}>
                {option.name[lang]}
              </span>
              <span
                className={cn(
                  "block leading-tight font-bold",
                  lg ? "text-[13px]" : "text-[10.5px] sm:text-[12px]",
                  on ? "text-yolk" : "text-body",
                )}
              >
                <Price
                  productId={product.id}
                  amount={unitPrice(product, next)}
                  wasClassName="text-[0.9em] text-inherit opacity-70"
                />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  ));
}
