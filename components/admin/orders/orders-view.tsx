"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { BranchName } from "@/lib/data/branches";
import type { OrderFilters, OrderPage, OrderTab } from "@/lib/data/orders";
import { cn, formatNumber } from "@/lib/utils";
import { ChevronIcon } from "@/components/ui/icons";
import { EmptyState, PageHead, Pagination } from "@/components/admin/ui";
import { SearchBox } from "@/components/admin/catalogue/table-parts";
import { OrderRows } from "./order-parts";

const TABS: OrderTab[] = [
  "active",
  "new",
  "preparing",
  "outForDelivery",
  "ready",
  "completed",
  "cancelled",
  "awaitingPayment",
  "all",
];

/** How often the list looks for new orders on its own. */
const REFRESH = 15_000;

/**
 * The orders. Filters live in the address, like the products list, and the
 * page keeps itself current: a new order shows up without anyone reloading.
 */
export function OrdersView({
  filters,
  result,
  branches,
}: {
  filters: OrderFilters;
  result: OrderPage;
  /** The person's branches. With more than one, they can filter by branch. */
  branches: BranchName[];
}) {
  const t = useTranslations("admin.orders");
  const tc = useTranslations("admin.c");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const [query, setQuery] = useState(filters.q);
  const manyBranches = branches.length > 1;
  const [loading, startLoading] = useTransition();
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) router.refresh();
    }, REFRESH);
    return () => window.clearInterval(timer);
  }, [router]);

  const show = (patch: Partial<OrderFilters>) => {
    clearTimeout(typing.current);
    const next = { ...filters, q: query.trim(), page: 1, ...patch };
    startLoading(() =>
      router.replace(
        {
          pathname: "/dashboard/orders",
          query: {
            ...(next.tab !== "active" && { tab: next.tab }),
            ...(next.q && { q: next.q }),
            ...(next.pay !== "all" && { pay: next.pay }),
            ...(next.type !== "all" && { type: next.type }),
            ...(next.from && { from: next.from }),
            ...(next.to && { to: next.to }),
            ...(next.branch && { branch: next.branch }),
            ...(next.page > 1 && { page: next.page }),
          },
        },
        { scroll: false },
      ),
    );
  };

  const search = (text: string) => {
    setQuery(text);
    clearTimeout(typing.current);
    typing.current = setTimeout(() => show({ q: text.trim() }), 300);
  };

  const filtered =
    filters.q !== "" ||
    filters.pay !== "all" ||
    filters.type !== "all" ||
    filters.from !== "" ||
    filters.to !== "" ||
    filters.branch !== null;

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead
        title={t("t")}
        subtitle={t("sub")}
        actions={
          <span className="flex items-center gap-2 rounded-full border-[3px] border-ox bg-cream2 px-4 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.12em] text-ox sh-3">
            <span aria-hidden className="relative flex size-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-grass opacity-70" />
              <span className="relative size-2.5 rounded-full bg-grass" />
            </span>
            {t("live")}
          </span>
        }
      />

      <div className="flex flex-wrap gap-[7px]" role="tablist" aria-label={t("t")}>
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={filters.tab === tab}
            onClick={() => show({ tab })}
            className={cn(
              "chip",
              filters.tab === tab ? "bg-ox text-cream" : tab === "new" && result.counts.new > 0 ? "bg-yolk text-ox" : "bg-cream2 text-ox",
            )}
          >
            {t(`tabs.${tab}`)} <span className="opacity-60">{formatNumber(result.counts[tab] ?? 0, locale)}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-[22px] border-4 border-ox bg-cream2 p-3 sh-5">
        <SearchBox value={query} label={t("searchPh")} onChange={search} />
        {manyBranches && (
          <span className="relative flex-[0_1_200px]">
            <select
              value={filters.branch ?? ""}
              onChange={(e) => show({ branch: e.target.value ? Number(e.target.value) : null })}
              aria-label={t("filter.branch")}
              className="field-select w-full rounded-full border-[3px] border-ox bg-ox ps-4 pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-cream"
            >
              <option value="">{t("filter.branch_all")}</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name[lang]}
                </option>
              ))}
            </select>
            <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-cream" />
          </span>
        )}
        {(
          [
            ["pay", ["all", "cash", "card"]],
            ["type", ["all", "delivery", "pickup"]],
          ] as const
        ).map(([key, options]) => (
          <span key={key} className="relative flex-[0_1_170px]">
            <select
              value={filters[key]}
              onChange={(e) => show({ [key]: e.target.value } as Partial<OrderFilters>)}
              aria-label={t(`filter.${key}`)}
              className="field-select w-full rounded-full border-[3px] border-ox bg-yolk ps-4 pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox"
            >
              {options.map((option) => (
                <option key={option} value={option}>
                  {t(`filter.${key}_${option}`)}
                </option>
              ))}
            </select>
            <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-ox" />
          </span>
        ))}
        <label className="flex items-center gap-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox">
          {t("from")}
          <input type="date" value={filters.from} onChange={(e) => show({ from: e.target.value })} className="rounded-full border-[3px] border-ox bg-white px-3 pt-2 pb-1.5 text-[12.5px] font-bold" />
        </label>
        <label className="flex items-center gap-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox">
          {t("to")}
          <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => show({ to: e.target.value })} className="rounded-full border-[3px] border-ox bg-white px-3 pt-2 pb-1.5 text-[12.5px] font-bold" />
        </label>
        <span aria-live="polite" className="text-[11px] font-extrabold tracking-[0.16em] text-mut">
          {formatNumber(result.total, locale)} {tc("results")}
        </span>
      </div>

      <div className="adm-panel sh-7">
        <div aria-busy={loading} className={cn("overflow-x-auto transition-opacity", loading && "opacity-50")}>
          <div className="min-w-[1000px]">
            <OrderRows rows={result.rows} showBranch={manyBranches} />
            {result.rows.length === 0 &&
              (filtered ? (
                <EmptyState
                  title={tc("noMatch")}
                  actionLabel={tc("clearFilters")}
                  onAction={() => {
                    setQuery("");
                    show({ q: "", pay: "all", type: "all", from: "", to: "", branch: null });
                  }}
                />
              ) : (
                <p className="display px-5 py-[52px] text-center text-[30px] leading-none text-ox">
                  {t(filters.tab === "active" || filters.tab === "new" ? "emptyActive" : "empty")}
                </p>
              ))}
          </div>
        </div>
        {result.pages > 1 && (
          <Pagination
            label={`${tc("page")} ${formatNumber(result.page, locale)} ${tc("of")} ${formatNumber(result.pages, locale)}`}
            canPrev={result.page > 1}
            canNext={result.page < result.pages}
            onPrev={() => show({ page: result.page - 1 })}
            onNext={() => show({ page: result.page + 1 })}
            prevLabel={tc("prev")}
            nextLabel={tc("next")}
          />
        )}
      </div>
    </div>
  );
}
