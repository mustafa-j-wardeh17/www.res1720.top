"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { CustomerFilters, CustomerRow } from "@/lib/data/orders";
import { formatAgorot } from "@/lib/money";
import { displayPhone } from "@/lib/phone";
import { cn, formatNumber, formatPercent } from "@/lib/utils";
import { ChevronIcon } from "@/components/ui/icons";
import { EmptyState, PageHead, Pagination } from "@/components/admin/ui";
import { SearchBox } from "@/components/admin/catalogue/table-parts";
import { Placed } from "@/components/admin/orders/order-parts";

const SORTS = ["recent", "orders", "spent", "new"] as const;

export function CustomersView({
  filters,
  result,
}: {
  filters: CustomerFilters;
  result: { rows: CustomerRow[]; total: number; page: number; pages: number };
}) {
  const t = useTranslations("admin.customers");
  const tc = useTranslations("admin.c");
  const locale = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState(filters.q);
  const [loading, startLoading] = useTransition();
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = (patch: Partial<CustomerFilters>) => {
    clearTimeout(typing.current);
    const next = { ...filters, q: query.trim(), page: 1, ...patch };
    startLoading(() =>
      router.replace(
        {
          pathname: "/dashboard/customers",
          query: {
            ...(next.q && { q: next.q }),
            ...(next.sort !== "recent" && { sort: next.sort }),
            ...(next.page > 1 && { page: next.page }),
          },
        },
        { scroll: false },
      ),
    );
  };

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead title={t("t")} subtitle={t("sub")} />

      <div className="flex flex-wrap items-center gap-3 rounded-[22px] border-4 border-ox bg-cream2 p-3 sh-5">
        <SearchBox
          value={query}
          label={t("searchPh")}
          onChange={(text) => {
            setQuery(text);
            clearTimeout(typing.current);
            typing.current = setTimeout(() => show({ q: text.trim() }), 300);
          }}
        />
        <span className="relative flex-[0_1_220px]">
          <select
            value={filters.sort}
            onChange={(e) => show({ sort: e.target.value as CustomerFilters["sort"] })}
            aria-label={t("sort")}
            className="field-select w-full rounded-full border-[3px] border-ox bg-yolk ps-4 pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox"
          >
            {SORTS.map((sort) => (
              <option key={sort} value={sort}>
                {t(`sorts.${sort}`)}
              </option>
            ))}
          </select>
          <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-ox" />
        </span>
        <span aria-live="polite" className="text-[11px] font-extrabold tracking-[0.16em] text-mut">
          {formatNumber(result.total, locale)} {tc("results")}
        </span>
      </div>

      <div className="adm-panel sh-7">
        <div aria-busy={loading} className={cn("overflow-x-auto transition-opacity", loading && "opacity-50")}>
          <div className="min-w-[760px]">
            <div className="adm-head cols-cust">
              <span>{t("cName")}</span>
              <span>{t("cPhone")}</span>
              <span>{t("cOrders")}</span>
              <span>{t("cSpent")}</span>
              <span>{t("cLast")}</span>
              <span>{t("cDiscount")}</span>
            </div>
            {result.rows.map((row) => (
              <Link key={row.id} href={`/dashboard/customers/${row.id}`} className="adm-row cols-cust focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-red">
                <span className="truncate text-[14px] font-extrabold text-ox">{row.name}</span>
                <span dir="ltr" className="justify-self-start text-[13px] font-bold text-body">{displayPhone(row.phone, locale)}</span>
                <span className="text-[14px] font-extrabold text-ox">{formatNumber(row.orders, locale)}</span>
                <span className="text-[14px] font-extrabold text-ox">{formatAgorot(row.spent, locale)}</span>
                {row.lastOrderAt ? <Placed at={row.lastOrderAt} /> : <span className="text-mut">—</span>}
                <span>
                  {row.discountPercent > 0 ? (
                    <span className="status-pill bg-mint text-ox">{formatPercent(row.discountPercent, locale)}</span>
                  ) : (
                    <span className="text-mut">—</span>
                  )}
                </span>
              </Link>
            ))}
            {result.rows.length === 0 &&
              (filters.q ? (
                <EmptyState
                  title={tc("noMatch")}
                  actionLabel={tc("clearFilters")}
                  onAction={() => {
                    setQuery("");
                    show({ q: "" });
                  }}
                />
              ) : (
                <p className="px-5 py-[52px] text-center">
                  <span className="display block text-[30px] leading-none text-ox">{t("emptyT")}</span>
                  <span className="mx-auto mt-3 block max-w-[460px] text-[14px] font-semibold text-body">{t("emptySub")}</span>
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
