"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { resolveLines, useCart } from "@/lib/store/cart";
import { useCustomer } from "@/lib/store/customer";
import { useUi } from "@/lib/store/ui";
import { track } from "@/lib/funnel-client";
import { cn, formatDate, formatNumber, initials } from "@/lib/utils";
import { RefreshIcon } from "@/components/ui/icons";
import { LazyImage } from "./lazy-image";
import { useProducts } from "./menu-provider";

/**
 * The last order placed from this phone, back in the bag in one tap. Only
 * what is still on the menu comes back, at today's prices; the bag was kept
 * with the order on this phone (lib/store/customer.ts), never on the server.
 */
export function useReorder() {
  const products = useProducts();
  const last = useCustomer((s) =>
    s.hydrated ? s.orders.find((o) => o.items && Object.keys(o.items).length > 0) : undefined,
  );
  const add = useCart((s) => s.add);
  const setOpen = useCart((s) => s.setOpen);
  const pushToast = useUi((s) => s.pushToast);
  const t = useTranslations("again");

  const lines = useMemo(
    () => (last?.items ? resolveLines(last.items, products) : []),
    [last, products],
  );

  const reorder = () => {
    for (const line of lines) add(line.product, line.qty, line.options);
    track("add");
    pushToast(t("added"));
    setOpen(true);
  };

  return lines.length > 0 && last ? { order: last, lines, reorder } : null;
}

/** The home page's "order again" card, for someone who has ordered before. */
export function OrderAgain({ className }: { className?: string }) {
  const t = useTranslations("again");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const again = useReorder();
  if (!again) return null;

  const { order, lines, reorder } = again;
  const count = lines.reduce((n, line) => n + line.qty, 0);
  const names = lines
    .slice(0, 2)
    .map((line) => `${formatNumber(line.qty, locale)}× ${line.product.name[lang]}`)
    .join(lang === "ar" ? "، " : ", ");
  const more = lines.length - 2;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-[24px] border-4 border-ox bg-cream2 p-3 shadow-[5px_6px_0_var(--color-ox)] sm:flex-nowrap sm:gap-4 sm:p-4",
        className,
      )}
    >
      <div className="flex flex-none -space-x-3 rtl:space-x-reverse">
        {lines.slice(0, 3).map((line) => (
          <span
            key={line.key}
            className="grid size-12 place-items-center overflow-hidden rounded-full border-[3px] border-ox bg-white sm:size-14"
          >
            {line.product.images[0] ? (
              <LazyImage
                src={line.product.images[0]}
                alt=""
                width={56}
                height={56}
                spinner={false}
                frameClassName="size-full"
                className="size-full object-contain"
              />
            ) : (
              <span className="display text-[18px] text-ox">{initials(line.product.name[lang])}</span>
            )}
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1 basis-[160px]">
        <p className="text-[11px] font-extrabold tracking-[0.16em] text-red-ink uppercase">
          {t("title")} · {formatDate(order.at, locale)}
        </p>
        <p className="mt-0.5 truncate text-[15px] font-extrabold text-ox">
          {names}
          {more > 0 && <span className="text-body"> {t("more", { n: formatNumber(more, locale) })}</span>}
        </p>
        <p className="text-[12px] font-semibold text-body">
          {t("count", { count, n: formatNumber(count, locale) })}
        </p>
      </div>

      <button
        type="button"
        onClick={reorder}
        className="btn btn-sm w-full flex-none bg-yolk text-ox sh-4 hover:-translate-y-0.5 sm:w-auto"
      >
        <RefreshIcon className="size-4" />
        {t("button")}
      </button>
    </div>
  );
}
