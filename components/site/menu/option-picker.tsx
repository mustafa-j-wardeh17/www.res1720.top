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
}: {
  product: Product;
  /** One option per group, in group order. */
  picked: ProductOption[];
  onPick: (next: ProductOption[]) => void;
}) {
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";

  return product.optionGroups?.map((group, groupIndex) => (
    <fieldset key={group.id} className="min-w-0">
      <legend className="mb-1 text-[11px] font-extrabold tracking-[0.1em] text-ox sm:mb-1.5 sm:text-[12px]">
        {group.name[lang]}
      </legend>
      <div className="flex flex-wrap gap-1 sm:gap-1.5">
        {group.options.map((option) => {
          const on = picked[groupIndex].id === option.id;
          const next = picked.map((p, i) => (i === groupIndex ? option : p));

          return (
            <label
              key={option.id}
              className={cn(
                "relative min-w-0 flex-[1_1_40px] cursor-pointer rounded-[12px] border-2 border-ox px-0.5 pt-1.5 pb-1 text-center sm:flex-[1_1_60px] sm:rounded-[14px] sm:border-[3px] sm:px-1 sm:pt-2 sm:pb-1.5 transition-colors duration-200 has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-red",
                on ? "bg-ox text-cream" : "bg-white text-ox hover:bg-yolk",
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
              <span className="block text-[13px] leading-tight font-extrabold sm:text-[15px]">
                {option.name[lang]}
              </span>
              <span
                className={cn(
                  "block text-[10.5px] leading-tight font-bold sm:text-[12px]",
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
