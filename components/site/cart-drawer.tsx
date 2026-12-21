"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { countOf, useCart } from "@/lib/store/cart";
import { useCustomer } from "@/lib/store/customer";
import { formatAgorot, toAgorot } from "@/lib/money";
import { salePrice } from "@/lib/pricing";
import { optionsLabel } from "@/lib/product-options";
import { pairings } from "@/lib/pairings";
import { cn, formatNumber, initials, formatOrderNo } from "@/lib/utils";
import { LazyImage } from "./lazy-image";
import { Price } from "./price";
import { useCartLines, useProducts, useSale } from "./menu-provider";
import { SideList } from "./side-list";
import { useReorder } from "./order-again";
import { RefreshIcon } from "@/components/ui/icons";
import { useScrollLock } from "./motion-provider";

/** Loaded the first time the bag is opened (cart-drawer-host.tsx). */
export default function CartDrawer() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();

  const wantOpen = useCart((s) => s.open);
  // Mounted closed, opened a frame later, so the first opening slides too.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const open = wantOpen && ready;
  const setOpen = useCart((s) => s.setOpen);
  const step = useCart((s) => s.step);
  const removeLine = useCart((s) => s.remove);
  const lastOrder = useCustomer((s) => (s.hydrated ? s.orders[0] : undefined));
  const sale = useSale();

  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const lines = useCartLines();
  const count = countOf(lines);
  const products = useProducts();
  const again = useReorder();
  // "On the side?": what the bag has no category of yet (lib/pairings.ts).
  const sides = useMemo(
    () =>
      pairings(products.values(), {
        cats: lines.map((l) => l.product.cat),
        ids: lines.map((l) => l.product.id),
      }),
    [products, lines],
  );
  const subtotal = lines.reduce(
    (sum, line) =>
      sum +
      salePrice(toAgorot(line.unitPrice), sale[line.product.id] ?? 0) *
        line.qty,
    0,
  );

  // Overlay behaviour: freeze the page, trap Escape, focus the close button.
  useScrollLock(open);
  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const timer = setTimeout(() => closeRef.current?.focus(), 60);

    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, [open, setOpen]);

  const go = (path: string) => {
    setOpen(false);
    router.push(path);
  };

  return (
    <div
      className={cn(
        "fixed inset-0 z-[1000]",
        open ? "drawer-open" : "pointer-events-none invisible",
      )}
      aria-hidden={!open}
    >
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-label={t("common.close")}
        onClick={() => setOpen(false)}
        className="drawer-scrim absolute inset-0 w-full cursor-default bg-ink/60 backdrop-blur-[3px]"
      />

      <aside
        ref={panelRef}
        role="dialog"
        aria-modal={open}
        aria-label={t("cart.title")}
        className="drawer-panel absolute inset-y-0 flex w-[min(460px,100%)] flex-col bg-cream shadow-[-14px_0_40px_rgb(0_0_0_/_0.3)] border-s-[6px] border-ox end-0"
      >
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex flex-none items-center justify-between gap-3 bg-ox px-5 pt-5 pb-4 text-cream">
          <div>
            <div className="display text-[32px] leading-none text-yolk">
              {t("cart.title")}
            </div>
            <div className="mt-1 text-[12px] font-bold tracking-[0.16em] opacity-75">
              {formatNumber(count, locale)} {t("cart.items")}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("common.close")}
            className="grid size-11 place-items-center rounded-full border-[3px] border-cream bg-red text-[22px] leading-none font-extrabold text-white transition-colors hover:bg-cream hover:text-red"
          >
            ×
          </button>
        </div>

        {/* ── Lines + details ─────────────────────────────────────────── */}
        {/* Its own scroll: the page behind is frozen, and Lenis would
            otherwise swallow the wheel over the list too. */}
        <div data-lenis-prevent className="flex-1 overflow-y-auto p-[18px]">
          {count === 0 ? (
            <div className="px-4 py-[50px] text-center">
              <div className="display text-[34px] leading-[1.05] text-ox">
                {t("cart.empty")}
              </div>
              <button
                type="button"
                onClick={() => go("/menu")}
                className="btn btn-md mt-5 bg-red text-white sh-5 btn-lift"
              >
                {t("cart.emptyBtn")}
              </button>
              {again && (
                <button
                  type="button"
                  onClick={again.reorder}
                  className="btn btn-md mx-auto mt-3 flex bg-yolk text-ox sh-5 btn-lift"
                >
                  <RefreshIcon className="size-4" />
                  {t("again.button")}
                </button>
              )}
              {lastOrder && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    window.location.assign(lastOrder.path);
                  }}
                  className="mx-auto mt-6 block text-[13px] font-extrabold tracking-[0.08em] text-ox underline decoration-red decoration-[3px] underline-offset-4 hover:text-red"
                >
                  {t("cart.lastOrder", { n: formatOrderNo(lastOrder.id, locale) })}
                </button>
              )}
            </div>
          ) : (
            <>
              <ul className="grid gap-3">
                {lines.map(({ key, product, options, unitPrice, qty }) => {
                  const lang = locale === "ar" ? "ar" : "en";
                  const name = product.name[lang];
                  return (
                    <li
                      key={key}
                      className="grid grid-cols-[64px_1fr] gap-3 rounded-[20px] border-4 border-ox bg-cream2 p-2.5 sh-4"
                    >
                      <div
                        className={cn(
                          "grid size-16 place-items-center overflow-hidden rounded-[14px] border-[3px] border-ox",
                          product.images[0] ? "bg-white" : "bg-amber",
                        )}
                      >
                        {product.images[0] ? (
                          <LazyImage
                            src={product.images[0]}
                            alt=""
                            width={64}
                            height={64}
                            spinner={false}
                            frameClassName="size-full"
                            className="size-full object-contain"
                          />
                        ) : (
                          <span className="display text-[26px] text-ox">
                            {initials(name)}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="display text-[20px] leading-[1.05] text-ox">
                              {name}
                            </div>
                            {options.length > 0 && (
                              <div className="mt-1 text-[13px] leading-tight font-bold text-body">
                                {optionsLabel(options, lang)}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeLine(key)}
                            className="-m-2 flex-none p-2 text-[12px] font-extrabold tracking-[0.1em] text-red-ink hover:text-ox"
                          >
                            {t("cart.remove")}
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-0.5 rounded-full border-[3px] border-ox bg-white p-0.5">
                            <button
                              type="button"
                              onClick={() => step(key, -1)}
                              aria-label={t("menu.decrease")}
                              className="size-9 rounded-full text-[18px] leading-none font-extrabold hover:bg-yolk"
                            >
                              −
                            </button>
                            <span className="min-w-[20px] text-center text-[14px] font-extrabold">
                              {formatNumber(qty, locale)}
                            </span>
                            <button
                              type="button"
                              onClick={() => step(key, 1)}
                              aria-label={t("menu.increase")}
                              className="size-9 rounded-full text-[18px] leading-none font-extrabold hover:bg-yolk"
                            >
                              +
                            </button>
                          </div>
                          <span className="display text-[22px] leading-none text-red">
                            <Price productId={product.id} amount={unitPrice * qty} />
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {sides.length > 0 && (
                <div className="mt-5 grid gap-2.5">
                  <h3 className="text-[12px] font-extrabold tracking-[0.16em] text-ox uppercase">
                    {t("cart.sides")}
                  </h3>
                  <SideList products={sides} />
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Subtotal + checkout ─────────────────────────────────────── */}
        {count > 0 && (
          <div className="flex-none border-t-[5px] border-ox bg-cream2 px-[18px] pt-4 pb-5">
            <div className="mb-3 flex items-baseline justify-between text-ox">
              <span className="display text-[24px]">{t("cart.sub")}</span>
              <span className="display text-[30px] text-red">
                {formatAgorot(subtotal, locale)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => go("/checkout")}
              data-magnet="1"
              className="btn btn-lg w-full bg-red text-white sh-5 btn-lift"
            >
              {t("cart.checkout")}
            </button>
            <p className="mt-2.5 text-center text-[12px] font-semibold text-body">
              {t("cart.note")}
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
