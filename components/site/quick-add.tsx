"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Product } from "@/lib/types";
import { pickOptions } from "@/lib/product-options";
import { useCart } from "@/lib/store/cart";
import { useUi } from "@/lib/store/ui";
import { track } from "@/lib/funnel-client";
import { cn } from "@/lib/utils";
import { CheckIcon, PlusIcon } from "@/components/ui/icons";

/**
 * The round "+" on a product card where two share a row. A dish with choices
 * (a weight, a bun) opens its sheet so the choice is seen; anything else goes
 * straight in the bag, with a tick and a toast.
 */
export function QuickAdd({
  product,
  className,
}: {
  product: Product;
  className?: string;
}) {
  const t = useTranslations("menu");
  const locale = useLocale();
  const add = useCart((s) => s.add);
  const pushToast = useUi((s) => s.pushToast);
  const openProduct = useUi((s) => s.openProduct);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1400);
    return () => clearTimeout(timer);
  }, [added]);

  const name = product.name[locale === "ar" ? "ar" : "en"];
  const choose = (product.optionGroups?.length ?? 0) > 0;

  return (
    <button
      type="button"
      onClick={() => {
        if (choose) return openProduct(product.id);
        add(product, 1, pickOptions(product));
        setAdded(true);
        track("add");
        pushToast(`${t("added")} · ${name}`);
      }}
      aria-label={`${t(choose ? "choose" : "addOne")} — ${name}`}
      className={cn(
        "relative z-[2] grid size-11 flex-none place-items-center rounded-full border-[3px] border-ox text-ox shadow-[2px_3px_0_var(--color-ox)] transition-[background-color,transform] duration-200 active:translate-y-0.5 active:shadow-none",
        added ? "bg-lime" : "bg-yolk",
        className,
      )}
    >
      {added ? (
        <CheckIcon className="size-[18px]" />
      ) : (
        <PlusIcon className="size-[18px]" />
      )}
    </button>
  );
}
