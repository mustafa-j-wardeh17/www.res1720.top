"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Product } from "@/lib/types";
import { parseLineKey, pickOptions, unitPrice } from "@/lib/product-options";
import { formatAgorot, toAgorot } from "@/lib/money";
import { salePrice } from "@/lib/pricing";
import { pairings } from "@/lib/pairings";
import { useCart } from "@/lib/store/cart";
import { useUi } from "@/lib/store/ui";
import { track } from "@/lib/funnel-client";
import { cn, formatNumber } from "@/lib/utils";
import { BADGE_TONE } from "@/lib/badges";
import { Price } from "./price";
import { ProductPhotos } from "./product-photos";
import { OptionPicker } from "./menu/option-picker";
import { SideList } from "./side-list";
import { useProducts, useSalePercent } from "./menu-provider";
import { useScrollLock } from "./motion-provider";

/**
 * One dish, up close: every photo, the whole description, its choices, how
 * many, and what goes well with it, with the price for all of it on the
 * button. A sheet that rises from the bottom on a phone and a dialog on a
 * desktop. Mounted by product-sheet-host.tsx on first use, closed, then
 * opened a frame later so it slides in; kept mounted after closing so it can
 * slide away again. A new dish is a new mount (keyed), starting afresh.
 */
export default function ProductSheet({
  product,
  open,
}: {
  product: Product;
  open: boolean;
}) {
  const t = useTranslations("menu");
  const tc = useTranslations("common");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const close = useUi((s) => s.closeProduct);
  const pushToast = useUi((s) => s.pushToast);
  const add = useCart((s) => s.add);
  const items = useCart((s) => s.items);
  const products = useProducts();
  const percent = useSalePercent(product.id);

  const [qty, setQty] = useState(1);
  const [picked, setPicked] = useState(() => pickOptions(product));

  const name = product.name[lang];
  const unit = unitPrice(product, picked);
  const total = salePrice(toAgorot(unit), percent) * qty;

  const sides = useMemo(
    () =>
      pairings(
        products.values(),
        {
          cats: [product.cat],
          ids: [product.id, ...Object.keys(items).map((key) => parseLineKey(key).productId)],
        },
        4,
      ),
    [products, product, items],
  );

  // Overlay behaviour: freeze the page, close on Escape, focus inside, and
  // give focus back to whatever opened it.
  useScrollLock(open);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    track("view");
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const timer = setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 60);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
      opener?.focus?.({ preventScroll: true });
    };
  }, [open, close]);


  return (
    <div
      className={cn("fixed inset-0 z-[1000]", open ? "drawer-open sheet-open" : "pointer-events-none invisible")}
      aria-hidden={!open}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={tc("close")}
        onClick={close}
        className="drawer-scrim absolute inset-0 w-full cursor-default bg-ink/60 backdrop-blur-[3px]"
      />

      <section
        role="dialog"
        aria-modal={open}
        aria-labelledby="sheet-title"
        className="sheet-panel absolute inset-x-0 bottom-0 flex max-h-[92svh] flex-col overflow-hidden rounded-t-[30px] border-t-[5px] border-ox bg-cream shadow-[0_-14px_40px_rgb(0_0_0/0.3)] dt:max-h-[min(88vh,760px)] dt:w-[min(960px,92vw)] dt:flex-row dt:rounded-[34px] dt:border-[5px] dt:shadow-[12px_14px_0_var(--color-ox)]"
      >
        {/* The grab bar says "this slides" on a phone. */}
        <span aria-hidden className="absolute top-2 left-1/2 z-[4] h-1.5 w-12 -translate-x-1/2 rounded-full bg-ox/30 dt:hidden" />

        <button
          ref={closeRef}
          type="button"
          onClick={close}
          aria-label={tc("close")}
          className="absolute top-3.5 z-[5] grid size-11 place-items-center rounded-full border-[3px] border-ox bg-cream2 text-[22px] leading-none font-extrabold text-ox shadow-[2px_3px_0_var(--color-ox)] transition-colors end-3.5 hover:bg-red hover:text-white"
        >
          ×
        </button>

        {/* Desktop: the photo holds the left half while the details scroll. */}
        <div className="hidden flex-none border-e-[5px] border-ox bg-white dt:block dt:w-[48%]">
          <ProductPhotos
            eager
            images={product.images}
            name={name}
            sizes="460px"
            className="size-full rounded-none border-0"
          />
        </div>

        <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="px-4 pt-6 sm:px-6 dt:hidden">
            <ProductPhotos
            eager
              images={product.images}
              name={name}
              sizes="(max-width: 640px) 92vw, 600px"
              className="aspect-[1.3] max-h-[38svh] w-full"
            />
          </div>

          <div className="grid gap-4 px-4 pt-4 pb-5 sm:px-6 dt:px-7 dt:pt-8">
            <div className="grid gap-2 dt:pe-12">
              {product.badge && (
                <span
                  className={cn(
                    "w-fit -rotate-2 rounded-full border-[3px] border-ox px-3 pt-1.5 pb-[3px] text-[11px] font-extrabold tracking-[0.14em] uppercase",
                    BADGE_TONE[product.badge.tone],
                  )}
                >
                  {product.badge.name[lang]}
                </span>
              )}
              <h2 id="sheet-title" className="display text-[clamp(28px,4vw,40px)] leading-[1] text-ox">
                {name}
              </h2>
              <span className="display text-[26px] leading-none text-red">
                <Price productId={product.id} amount={unit} badge />
              </span>
              {product.desc[lang] && (
                <p className="text-[15px] leading-[1.55] font-medium text-body">
                  {product.desc[lang]}
                </p>
              )}
            </div>

            {(product.optionGroups?.length ?? 0) > 0 && (
              <div className="grid gap-3 rounded-[22px] border-[3px] border-ox bg-cream2 p-3.5">
                <OptionPicker
                  product={product}
                  picked={picked}
                  onPick={setPicked}
                  size="lg"
                />
              </div>
            )}

            {sides.length > 0 && (
              <div className="grid gap-2.5">
                <h3 className="text-[12px] font-extrabold tracking-[0.16em] text-ox uppercase">
                  {t("pairWith")}
                </h3>
                <SideList products={sides} />
              </div>
            )}
          </div>

          {/* ── Quantity + add, always in reach ───────────────────────── */}
          <div className="sticky bottom-0 z-[3] flex items-center gap-3 border-t-[4px] border-ox bg-cream2 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] sm:px-6 dt:px-7 dt:pb-4">
            <div
              role="group"
              aria-label={t("qty")}
              className="flex flex-none items-center gap-1 rounded-full border-[3px] border-ox bg-white p-1"
            >
              <button
                type="button"
                onClick={() => setQty((n) => Math.max(1, n - 1))}
                disabled={qty <= 1}
                aria-label={`${t("decrease")} — ${name}`}
                className="grid size-10 place-items-center rounded-full text-[20px] leading-none font-extrabold text-ox hover:bg-yolk disabled:opacity-35"
              >
                −
              </button>
              <span aria-live="polite" className="min-w-7 text-center text-[17px] font-extrabold text-ox">
                {formatNumber(qty, locale)}
              </span>
              <button
                type="button"
                onClick={() => setQty((n) => Math.min(99, n + 1))}
                aria-label={`${t("increase")} — ${name}`}
                className="grid size-10 place-items-center rounded-full text-[20px] leading-none font-extrabold text-ox hover:bg-yolk"
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                add(product, qty, picked);
                track("add");
                pushToast(`${t("added")} · ${name}`);
                close();
              }}
              className="btn min-h-[52px] flex-1 justify-between gap-3 rounded-full border-[3px] border-ox bg-red px-5 pt-[13px] pb-2.5 text-[13px] tracking-[0.12em] text-white shadow-[3px_4px_0_var(--color-ox)] transition-[background-color,transform] hover:bg-ox active:translate-y-0.5"
            >
              <span>{t("add")}</span>
              <span className="text-[15px] tracking-[0.04em]">{formatAgorot(total, locale)}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
