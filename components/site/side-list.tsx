"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Product } from "@/lib/types";
import { pickOptions, unitPrice } from "@/lib/product-options";
import { useCart } from "@/lib/store/cart";
import { useUi } from "@/lib/store/ui";
import { track } from "@/lib/funnel-client";
import { cn, initials } from "@/lib/utils";
import { PlusIcon } from "@/components/ui/icons";
import { LazyImage } from "./lazy-image";
import { Price } from "./price";

/**
 * A row of small extras, each one tap from the bag: "goes well with" in the
 * product sheet, "on the side?" in the cart (lib/pairings.ts picks them).
 * Swipes sideways when it does not fit.
 */
export function SideList({
  products,
  className,
}: {
  products: Product[];
  className?: string;
}) {
  const t = useTranslations("menu");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const add = useCart((s) => s.add);
  const pushToast = useUi((s) => s.pushToast);

  return (
    <ul
      className={cn(
        "scrollbar-none -mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pt-0.5 pb-2",
        className,
      )}
    >
      {products.map((product) => {
        const name = product.name[lang];
        return (
          <li
            key={product.id}
            className="flex w-[208px] flex-none snap-start items-center gap-2 rounded-[18px] border-[3px] border-ox bg-white p-1.5 pe-2 shadow-[2px_3px_0_var(--color-ox)]"
          >
            <span
              className={cn(
                "grid size-11 flex-none place-items-center overflow-hidden rounded-[12px] border-2 border-ox",
                product.images[0] ? "bg-white" : "bg-amber",
              )}
            >
              {product.images[0] ? (
                <LazyImage
                  src={product.images[0]}
                  alt=""
                  width={44}
                  height={44}
                  spinner={false}
                  frameClassName="size-full"
                  className="size-full object-contain"
                />
              ) : (
                <span className="display text-[17px] text-ox">{initials(name)}</span>
              )}
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="line-clamp-2 text-[12.5px] leading-tight font-extrabold text-ox">
                {name}
              </span>
              <span className="text-[12px] font-extrabold text-red-ink">
                <Price productId={product.id} amount={unitPrice(product)} />
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                add(product, 1, pickOptions(product));
                track("add");
                pushToast(`${t("added")} · ${name}`);
              }}
              aria-label={`${t("addOne")} — ${name}`}
              className="grid size-9 flex-none place-items-center rounded-full border-2 border-ox bg-yolk text-ox transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <PlusIcon className="size-4" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
