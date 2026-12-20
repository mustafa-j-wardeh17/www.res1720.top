"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { deleteCategory, setCategoryStatus } from "@/lib/actions/categories";
import type { CategoryRow } from "@/lib/data/catalogue";
import { useSubmit } from "@/lib/hooks/use-submit";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { PlusIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { useCan } from "@/components/admin/current-user";
import {
  EmptyState,
  PageHead,
  RowActions,
  StatusPill,
  ViewOnlyPill,
} from "@/components/admin/ui";
import { SearchBox, Thumb } from "./table-parts";

const FILTERS = ["all", "live", "draft"] as const;
type Filter = (typeof FILTERS)[number];

const matches = (category: CategoryRow, filter: Filter) =>
  filter === "all" || category.status === filter;

/** Every category, in menu order. No pages: a menu has a dozen at most. */
export function CategoriesTable({ categories }: { categories: CategoryRow[] }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const pushToast = useUi((s) => s.pushToast);
  const toggling = useSubmit();
  const removal = useSubmit();

  const can = useCan();
  const canWrite = can("categories", "write");
  const canEdit = can("categories", "edit");
  const canDelete = can("categories", "delete");

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [removing, setRemoving] = useState<CategoryRow | null>(null);

  const needle = query.trim().toLowerCase();
  const shown = categories.filter(
    (category) =>
      matches(category, filter) &&
      `${category.name.en} ${category.name.ar} ${category.slug}`
        .toLowerCase()
        .includes(needle),
  );

  const toggle = (category: CategoryRow) =>
    toggling.submit(
      () =>
        setCategoryStatus(
          category.id,
          category.status === "live" ? "draft" : "live",
        ),
      () => pushToast(t("cats.toggled")),
    );

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead
        title={t("cats.t")}
        subtitle={t("cats.sub")}
        actions={
          canWrite ? (
            <Link
              href="/dashboard/create-product-category"
              className="btn btn-sm bg-red text-white sh-5 btn-lift"
            >
              <PlusIcon />
              {t("cats.newBtn")}
            </Link>
          ) : (
            !canEdit && !canDelete && <ViewOnlyPill label={t("c.viewOnly")} />
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-[22px] border-4 border-ox bg-cream2 p-3 sh-5">
        <SearchBox
          value={query}
          label={t("cats.searchPh")}
          onChange={setQuery}
        />
        <div className="flex flex-wrap gap-[7px]">
          {FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={cn(
                "chip",
                filter === key ? "bg-ox text-cream" : "bg-cream2 text-ox",
              )}
            >
              {t(`c.${key}`)}{" "}
              <span className="opacity-60">
                {formatNumber(
                  categories.filter((category) => matches(category, key))
                    .length,
                  locale,
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      <FormAlert message={toggling.error} />

      <div className="adm-panel sh-7">
        <div className="overflow-x-auto">
          <div className="min-w-[860px]">
            <div className="adm-head cols-cats">
              <span>{t("cats.cImg")}</span>
              <span>{t("cats.cName")}</span>
              <span>{t("cats.cSlug")}</span>
              <span>{t("cats.cCount")}</span>
              <span>{t("cats.cOrder")}</span>
              <span>{t("c.status")}</span>
              <span className="text-end">{t("c.actions")}</span>
            </div>

            {shown.map((category) => (
              <div key={category.id} className="adm-row cols-cats">
                <Thumb src={category.image} name={category.name[lang]} />
                <span className="truncate text-[14.5px] font-extrabold text-ox">
                  {category.name[lang]}
                </span>
                <span
                  dir="ltr"
                  className="truncate text-start text-[12.5px] font-bold text-mut rtl:text-end"
                >
                  {category.slug}
                </span>
                <span className="text-[14px] font-extrabold text-ox">
                  {formatNumber(category.items, locale)}
                </span>
                <span className="text-[14px] font-extrabold text-ox">
                  {formatNumber(category.sortOrder, locale)}
                </span>
                <span className="justify-self-start">
                  <StatusPill
                    live={category.status === "live"}
                    label={t(`c.${category.status}`)}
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
                      ? `/dashboard/product-categories/${category.slug}/edit`
                      : undefined
                  }
                  onToggle={canEdit ? () => toggle(category) : undefined}
                  onDelete={canDelete ? () => setRemoving(category) : undefined}
                />
              </div>
            ))}

            {shown.length === 0 &&
              (categories.length > 0 ? (
                <EmptyState
                  title={t("c.noMatch")}
                  actionLabel={t("c.clearFilters")}
                  onAction={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                />
              ) : (
                <p className="display px-5 py-[52px] text-center text-[32px] leading-none text-ox">
                  {t("c.none")}
                </p>
              ))}
          </div>
        </div>
      </div>

      {removing && (
        <ConfirmDialog
          title={t("cats.delQ", { name: removing.name[lang] })}
          body={t("catF.dangerSub")}
          action={t("catF.delBtn")}
          busy={removal.busy}
          error={removal.error}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            removal.submit(
              () => deleteCategory(removing.id),
              () => {
                setRemoving(null);
                pushToast(t("cats.del"));
              },
            )
          }
        />
      )}
    </div>
  );
}
