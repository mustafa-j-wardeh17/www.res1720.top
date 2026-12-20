"use client";

import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { deleteProduct, setProductStatus } from "@/lib/actions/products";
import { BADGE_TONE, WITHOUT_BADGE } from "@/lib/badges";
import type {
  BadgeChoice,
  CategoryChoice,
  ProductFilters,
  ProductPage,
  ProductRow,
} from "@/lib/data/catalogue";
import { useSubmit } from "@/lib/hooks/use-submit";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber, money } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { ChevronIcon, ImageIcon, PlusIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { useCan } from "@/components/admin/current-user";
import {
  EmptyState,
  PageHead,
  Pagination,
  RowActions,
  StatusPill,
  ViewOnlyPill,
} from "@/components/admin/ui";
import { BadgeChip } from "./badge-chip";
import { SearchBox, Thumb } from "./table-parts";

const STATUSES = ["all", "live", "draft"] as const;

/**
 * The product list. Search, filters and page live in the address, and the
 * server answers with just the rows on screen — so the list is as quick with a
 * thousand products as with ten, and "back" returns to the same place in it.
 */
export function ProductsTable({
  filters,
  result,
  categories,
  badges,
}: {
  filters: ProductFilters;
  result: ProductPage;
  categories: CategoryChoice[];
  badges: BadgeChoice[];
}) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const toggling = useSubmit();
  const removal = useSubmit();

  const can = useCan();
  const canWrite = can("products", "write");
  const canEdit = can("products", "edit");
  const canDelete = can("products", "delete");

  const [query, setQuery] = useState(filters.q);
  const [loading, startLoading] = useTransition();
  const [removing, setRemoving] = useState<ProductRow | null>(null);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = (patch: Partial<ProductFilters>) => {
    clearTimeout(typing.current);
    const next = { ...filters, q: query.trim(), page: 1, ...patch };
    startLoading(() =>
      router.replace(
        {
          pathname: "/dashboard/products",
          query: {
            ...(next.q && { q: next.q }),
            ...(next.category && { category: next.category }),
            ...(next.badge && { badge: next.badge }),
            ...(next.status !== "all" && { status: next.status }),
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

  const clearFilters = () => {
    setQuery("");
    show({ q: "", category: "", badge: "", status: "all" });
  };

  const toggle = (product: ProductRow) =>
    toggling.submit(
      () =>
        setProductStatus(
          product.id,
          product.status === "live" ? "draft" : "live",
        ),
      () => pushToast(t("cats.toggled")),
    );

  const counts = {
    ...result.counts,
    all: result.counts.live + result.counts.draft,
  };
  const filtered =
    filters.q !== "" ||
    filters.category !== "" ||
    filters.badge !== "" ||
    filters.status !== "all";
  /** The badge being filtered by, for the dot of its colour. */
  const pickedBadge = badges.find(({ slug }) => slug === filters.badge);

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead
        title={t("prods.t")}
        subtitle={t("prods.sub")}
        actions={
          canWrite ? (
            <Link
              href="/dashboard/create-product"
              className="btn btn-sm bg-red text-white sh-5 btn-lift"
            >
              <PlusIcon />
              {t("prods.newBtn")}
            </Link>
          ) : (
            !canEdit && !canDelete && <ViewOnlyPill label={t("c.viewOnly")} />
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-[22px] border-4 border-ox bg-cream2 p-3 sh-5">
        <SearchBox
          value={query}
          label={t("prods.searchPh")}
          onChange={search}
        />

        <span className="relative flex-[0_1_210px]">
          <select
            value={filters.category}
            onChange={(event) => show({ category: event.target.value })}
            aria-label={t("prodF.cat")}
            className="field-select w-full rounded-full border-[3px] border-ox bg-yolk ps-4 pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox"
          >
            <option value="">{t("prods.catAll")}</option>
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name[lang]}
              </option>
            ))}
          </select>
          <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-ox" />
        </span>

        <span className="relative flex-[0_1_210px]">
          {pickedBadge && (
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-y-0 start-3 my-auto size-4 rounded-full border-[2.5px] border-ox",
                BADGE_TONE[pickedBadge.tone],
              )}
            />
          )}
          <select
            value={filters.badge}
            onChange={(event) => show({ badge: event.target.value })}
            aria-label={t("prods.badgeF")}
            className={cn(
              "field-select w-full rounded-full border-[3px] border-ox bg-yolk pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox",
              pickedBadge ? "ps-9" : "ps-4",
            )}
          >
            <option value="">{t("prods.badgeAll")}</option>
            {badges.map((badge) => (
              <option key={badge.slug} value={badge.slug}>
                {badge.name[lang]}
              </option>
            ))}
            <option value={WITHOUT_BADGE}>{t("prods.badgeNone")}</option>
          </select>
          <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-ox" />
        </span>

        <div className="flex flex-wrap gap-[7px]">
          {STATUSES.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => show({ status: key })}
              aria-pressed={filters.status === key}
              className={cn(
                "chip",
                filters.status === key
                  ? "bg-ox text-cream"
                  : "bg-cream2 text-ox",
              )}
            >
              {t(`c.${key}`)}{" "}
              <span className="opacity-60">
                {formatNumber(counts[key], locale)}
              </span>
            </button>
          ))}
        </div>

        <span
          aria-live="polite"
          className="text-[11px] font-extrabold tracking-[0.16em] text-mut"
        >
          {formatNumber(result.total, locale)} {t("c.results")}
        </span>
      </div>

      <FormAlert message={toggling.error} />

      <div className="adm-panel sh-7">
        <div
          aria-busy={loading}
          className={cn(
            "overflow-x-auto transition-opacity",
            loading && "opacity-50",
          )}
        >
          <div className="min-w-[900px]">
            <div className="adm-head cols-prods">
              <span>{t("prods.cImg")}</span>
              <span>{t("prods.cName")}</span>
              <span>{t("prods.cCat")}</span>
              <span>{t("prods.cPrice")}</span>
              <span>{t("prods.cPhotos")}</span>
              <span>{t("c.status")}</span>
              <span className="text-end">{t("c.actions")}</span>
            </div>

            {result.rows.map((product) => (
              <div key={product.id} className="adm-row cols-prods">
                <Thumb src={product.image} name={product.name[lang]} />

                {/* One language only. Both names are on the form, and both
                    are searched by the box above. */}
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-[14.5px] font-extrabold text-ox">
                    {product.name[lang]}
                  </span>
                  {product.badge && (
                    <BadgeChip
                      small
                      name={product.badge.name[lang]}
                      tone={product.badge.tone}
                      className="flex-none"
                    />
                  )}
                </span>

                <span className="truncate text-[12.5px] font-bold text-body">
                  {product.category[lang]}
                </span>

                <span className="text-[14px] font-extrabold text-ox">
                  {money(product.price, locale)}
                </span>

                <span
                  className={cn(
                    "flex items-center gap-1.5 text-[13px] font-extrabold",
                    product.photos > 0 ? "text-ox" : "text-red",
                  )}
                >
                  <ImageIcon className="size-[18px]" />
                  {formatNumber(product.photos, locale)}
                </span>

                <span className="justify-self-start">
                  <StatusPill
                    live={product.status === "live"}
                    label={t(`c.${product.status}`)}
                  />
                </span>

                <RowActions
                  labels={{
                    toggle: t("c.toggleStatus"),
                    edit: t("c.edit"),
                    delete: t("c.delete"),
                  }}
                  editHref={
                    canEdit
                      ? `/dashboard/products/${product.slug}/edit`
                      : undefined
                  }
                  onToggle={canEdit ? () => toggle(product) : undefined}
                  onDelete={canDelete ? () => setRemoving(product) : undefined}
                />
              </div>
            ))}

            {result.rows.length === 0 &&
              (filtered ? (
                <EmptyState
                  title={t("c.noMatch")}
                  actionLabel={t("c.clearFilters")}
                  onAction={clearFilters}
                />
              ) : (
                <p className="display px-5 py-[52px] text-center text-[32px] leading-none text-ox">
                  {t("c.none")}
                </p>
              ))}
          </div>
        </div>

        {result.pages > 1 && (
          <Pagination
            label={`${t("c.page")} ${formatNumber(result.page, locale)} ${t("c.of")} ${formatNumber(result.pages, locale)}`}
            canPrev={result.page > 1}
            canNext={result.page < result.pages}
            onPrev={() => show({ page: result.page - 1 })}
            onNext={() => show({ page: result.page + 1 })}
            prevLabel={t("c.prev")}
            nextLabel={t("c.next")}
          />
        )}
      </div>

      {removing && (
        <ConfirmDialog
          title={t("prods.delQ", { name: removing.name[lang] })}
          body={t("prodF.dangerSub")}
          action={t("prodF.delBtn")}
          busy={removal.busy}
          error={removal.error}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            removal.submit(
              () => deleteProduct(removing.id),
              () => {
                setRemoving(null);
                pushToast(t("prods.del"));
              },
            )
          }
        />
      )}
    </div>
  );
}
