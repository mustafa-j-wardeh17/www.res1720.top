"use client";

import { useNow } from "@/components/clock";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { saveDiscounts } from "@/lib/actions/order-settings";
import type { DiscountProduct, OrderSettingsView } from "@/lib/data/order-settings";
import { useSubmit } from "@/lib/hooks/use-submit";
import { formatAgorot } from "@/lib/money";
import { salePrice } from "@/lib/pricing";
import { shopDay } from "@/lib/orders/schedule";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import { SearchBox } from "@/components/admin/catalogue/table-parts";
import { BadgeChip } from "@/components/admin/catalogue/badge-chip";
import { Pagination } from "@/components/admin/ui";
import { ChevronIcon } from "@/components/ui/icons";
import { BADGE_TONE, WITHOUT_BADGE } from "@/lib/badges";
import { PeriodPill, periodState, Switch } from "@/components/admin/switch";
import { readAmount } from "./delivery-tab";
import { Panel } from "./panel";

const PAGE_SIZE = 10;
const SALE_FILTERS = ["all", "on", "off"] as const;

interface Filters {
  query: string;
  category: string;
  /** A badge's slug, WITHOUT_BADGE, or "" for any. */
  badge: string;
  sale: (typeof SALE_FILTERS)[number];
}

export function DiscountsTab({
  settings,
  products,
}: {
  settings: OrderSettingsView;
  products: DiscountProduct[];
}) {
  const t = useTranslations("admin.settings.discounts");
  const tc = useTranslations("admin.c");
  const tp = useTranslations("admin.prods");
  const locale = useLocale();
  const now = useNow();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const today = shopDay(now);

  const [form, setForm] = useState({
    orderDiscountEnabled: settings.orderDiscountEnabled,
    orderDiscountKind: settings.orderDiscountKind,
    orderDiscountValue: settings.orderDiscountValue ? String(settings.orderDiscountValue) : "",
    orderDiscountMinimum: settings.orderDiscountMinimum === null ? "" : String(settings.orderDiscountMinimum),
    orderDiscountFrom: settings.orderDiscountFrom ?? "",
    orderDiscountUntil: settings.orderDiscountUntil ?? "",
    productDiscountsEnabled: settings.productDiscountsEnabled,
    productDiscountsFrom: settings.productDiscountsFrom ?? "",
    productDiscountsUntil: settings.productDiscountsUntil ?? "",
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  /** Product id → percent typed, "" for none. */
  const [percents, setPercents] = useState<Record<number, string>>(() =>
    Object.fromEntries(products.filter((p) => p.percent > 0).map((p) => [p.id, String(p.percent)])),
  );
  const [filters, setFilters] = useState<Filters>({ query: "", category: "", badge: "", sale: "all" });
  const [page, setPage] = useState(1);
  /** Any filter change starts again from the first page. */
  const filter = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const [bulk, setBulk] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saving = useSubmit((field, message) => setErrors({ [field]: message }));

  /** The categories and badges the products use, in menu order, for the filters. */
  const { categories, badges } = useMemo(() => {
    const categories = new Map<string, DiscountProduct["category"]>();
    const badges = new Map<string, NonNullable<DiscountProduct["badge"]>>();
    for (const p of products) {
      if (!categories.has(p.categorySlug)) categories.set(p.categorySlug, p.category);
      if (p.badge && !badges.has(p.badge.slug)) badges.set(p.badge.slug, p.badge);
    }
    return { categories: [...categories], badges: [...badges.values()] };
  }, [products]);
  const pickedBadge = badges.find((b) => b.slug === filters.badge);

  /** Every product the search, category and badge match, before the sale filter. */
  const matching = useMemo(() => {
    const text = filters.query.trim().toLowerCase();
    return products.filter(
      (p) =>
        (!filters.category || p.categorySlug === filters.category) &&
        (!filters.badge || (filters.badge === WITHOUT_BADGE ? !p.badge : p.badge?.slug === filters.badge)) &&
        (!text ||
          p.name.en.toLowerCase().includes(text) ||
          p.name.ar.includes(text) ||
          p.category[lang].toLowerCase().includes(text)),
    );
  }, [products, filters.query, filters.category, filters.badge, lang]);
  const saleCounts = {
    all: matching.length,
    on: matching.filter((p) => percents[p.id]).length,
    off: matching.filter((p) => !percents[p.id]).length,
  };
  const shown = filters.sale === "all" ? matching : matching.filter((p) => Boolean(percents[p.id]) === (filters.sale === "on"));
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  // Clearing a percentage under "on sale" can empty the last page: stay in range.
  const current = Math.min(page, pages);
  const pageRows = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filtered = filters.query.trim() !== "" || filters.category !== "" || filters.badge !== "" || filters.sale !== "all";
  const onSale = Object.values(percents).filter(Boolean).length;

  const orderState = periodState(form.orderDiscountEnabled, form.orderDiscountFrom || null, form.orderDiscountUntil || null, today);
  const productState = periodState(form.productDiscountsEnabled, form.productDiscountsFrom || null, form.productDiscountsUntil || null, today);

  const validPercent = (text: string) => /^\d{1,2}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 90;

  const submit = () => {
    const next: Record<string, string> = {};
    const value = form.orderDiscountValue.trim() ? readAmount(form.orderDiscountValue) : 0;
    const minimum = form.orderDiscountMinimum.trim() ? readAmount(form.orderDiscountMinimum) : null;
    if (form.orderDiscountEnabled) {
      if (form.orderDiscountKind === "percent" ? !validPercent(form.orderDiscountValue) : !(value > 0)) {
        next.orderDiscountValue = form.orderDiscountKind === "percent" ? t("percentInvalid") : t("amountInvalid");
      }
    }
    if (minimum !== null && Number.isNaN(minimum)) next.orderDiscountMinimum = t("amountInvalid");
    const bad = Object.entries(percents).find(([, text]) => text && !validPercent(text));
    if (bad) next.products = t("percentInvalid");
    if (form.productDiscountsEnabled && onSale === 0) next.products = t("pickProducts");
    setErrors(next);
    if (Object.keys(next).length) return;

    saving.submit(
      () =>
        saveDiscounts({
          orderDiscountEnabled: form.orderDiscountEnabled,
          orderDiscountKind: form.orderDiscountKind,
          orderDiscountValue: Number.isNaN(value) ? 0 : value,
          orderDiscountMinimum: minimum,
          orderDiscountFrom: form.orderDiscountFrom || null,
          orderDiscountUntil: form.orderDiscountUntil || null,
          productDiscountsEnabled: form.productDiscountsEnabled,
          productDiscountsFrom: form.productDiscountsFrom || null,
          productDiscountsUntil: form.productDiscountsUntil || null,
          products: Object.entries(percents)
            .filter(([, text]) => text)
            .map(([id, text]) => ({ id: Number(id), percent: Number(text) })),
        }),
      () => {
        pushToast(t("saved"));
        router.refresh();
      },
    );
  };

  const dates = (fromKey: "orderDiscountFrom" | "productDiscountsFrom", untilKey: "orderDiscountUntil" | "productDiscountsUntil") => (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t("from")} hint={t("fromHint")} error={errors[fromKey]}>
        {(props) => <input {...props} type="date" value={form[fromKey]} onChange={(e) => set({ [fromKey]: e.target.value })} />}
      </Field>
      <Field label={t("until")} hint={t("untilHint")} error={errors[untilKey]}>
        {(props) => <input {...props} type="date" value={form[untilKey]} min={form[fromKey] || undefined} onChange={(e) => set({ [untilKey]: e.target.value })} />}
      </Field>
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="contents"
    >
      <Panel title={t("orderT")} subtitle={t("orderSub")} aside={<PeriodPill state={orderState} label={t(`state.${orderState}`)} />}>
        <div className="grid gap-3">
          <Switch checked={form.orderDiscountEnabled} onChange={(on) => set({ orderDiscountEnabled: on })} label={t("orderOn")} description={t("orderOnSub")} />
          {form.orderDiscountEnabled && (
            <>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("kind")}>
                {(["percent", "amount"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="radio"
                    aria-checked={form.orderDiscountKind === kind}
                    onClick={() => set({ orderDiscountKind: kind })}
                    className={cn("chip", form.orderDiscountKind === kind ? "bg-ox text-cream" : "bg-white text-ox")}
                  >
                    {t(`kinds.${kind}`)}
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={form.orderDiscountKind === "percent" ? t("percent") : t("amount")} error={errors.orderDiscountValue}>
                  {(props) => <input {...props} inputMode="decimal" dir="ltr" value={form.orderDiscountValue} onChange={(e) => set({ orderDiscountValue: e.target.value })} placeholder={form.orderDiscountKind === "percent" ? "10" : "15"} />}
                </Field>
                <Field label={t("minimum")} hint={t("minimumHint")} error={errors.orderDiscountMinimum}>
                  {(props) => <input {...props} inputMode="decimal" dir="ltr" value={form.orderDiscountMinimum} onChange={(e) => set({ orderDiscountMinimum: e.target.value })} placeholder="100" />}
                </Field>
              </div>
              {dates("orderDiscountFrom", "orderDiscountUntil")}
            </>
          )}
          <p className="text-[12.5px] font-semibold text-body">{t("stackNote")}</p>
        </div>
      </Panel>

      <Panel title={t("productsT")} subtitle={t("productsSub")} aside={<PeriodPill state={productState} label={t(`state.${productState}`)} />}>
        <div className="grid gap-3">
          <Switch checked={form.productDiscountsEnabled} onChange={(on) => set({ productDiscountsEnabled: on })} label={t("productsOn")} description={t("productsOnSub", { n: formatNumber(onSale, locale) })} />
          {form.productDiscountsEnabled && dates("productDiscountsFrom", "productDiscountsUntil")}

          {/* ── Filters ── */}
          <div className="grid gap-2.5 rounded-[20px] border-[3px] border-ox bg-white p-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchBox value={filters.query} label={t("search")} onChange={(query) => filter({ query })} />
              <span className="relative min-w-0 flex-[1_1_180px]">
                <select
                  value={filters.category}
                  onChange={(e) => filter({ category: e.target.value })}
                  aria-label={tp("catAll")}
                  className="field-select w-full rounded-full border-[3px] border-ox bg-yolk ps-4 pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox"
                >
                  <option value="">{tp("catAll")}</option>
                  {categories.map(([slug, name]) => (
                    <option key={slug} value={slug}>
                      {name[lang]}
                    </option>
                  ))}
                </select>
                <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-ox" />
              </span>
              <span className="relative min-w-0 flex-[1_1_180px]">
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
                  onChange={(e) => filter({ badge: e.target.value })}
                  aria-label={tp("badgeF")}
                  className={cn(
                    "field-select w-full rounded-full border-[3px] border-ox bg-yolk pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox",
                    pickedBadge ? "ps-9" : "ps-4",
                  )}
                >
                  <option value="">{tp("badgeAll")}</option>
                  {badges.map((badge) => (
                    <option key={badge.slug} value={badge.slug}>
                      {badge.name[lang]}
                    </option>
                  ))}
                  <option value={WITHOUT_BADGE}>{tp("badgeNone")}</option>
                </select>
                <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-ox" />
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label={t("status")} className="flex flex-wrap gap-[7px]">
                {SALE_FILTERS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filters.sale === key}
                    onClick={() => filter({ sale: key })}
                    className={cn("chip", filters.sale === key ? "bg-ox text-cream" : "bg-cream2 text-ox")}
                  >
                    {key === "all" ? tc("all") : key === "on" ? t("onlyOnSale") : t("notOnSale")}{" "}
                    <span className="opacity-60">{formatNumber(saleCounts[key], locale)}</span>
                  </button>
                ))}
              </div>
              <span className="flex-1" />
              {filtered && (
                <button
                  type="button"
                  onClick={() => filter({ query: "", category: "", badge: "", sale: "all" })}
                  className="text-[11.5px] font-extrabold tracking-[0.14em] text-red hover:text-ox"
                >
                  {tc("clearFilters")}
                </button>
              )}
              <span aria-live="polite" className="text-[11px] font-extrabold tracking-[0.16em] text-mut">
                {formatNumber(shown.length, locale)} {tc("results")}
              </span>
            </div>
          </div>

          {/* ── Bulk ── */}
          <div className="flex flex-wrap items-end gap-2.5 rounded-2xl bg-white p-3">
            <Field label={t("bulk")} className="w-[140px]">
              {(props) => <input {...props} inputMode="numeric" dir="ltr" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder="15" />}
            </Field>
            <button
              type="button"
              disabled={!validPercent(bulk) || shown.length === 0}
              onClick={() => setPercents((p) => ({ ...p, ...Object.fromEntries(shown.map((x) => [x.id, bulk.trim()])) }))}
              className="btn btn-sm bg-ox text-cream disabled:opacity-40"
            >
              {t("bulkApply", { n: formatNumber(shown.length, locale) })}
            </button>
            <button
              type="button"
              disabled={shown.length === 0}
              onClick={() => setPercents((p) => { const next = { ...p }; for (const x of shown) delete next[x.id]; return next; })}
              className="btn btn-sm border-[3px] border-ox bg-white text-ox disabled:opacity-40"
            >
              {t("bulkClear")}
            </button>
            <p className="basis-full text-[12px] font-semibold text-mut">{t("bulkHint")}</p>
          </div>
          {errors.products && <p role="alert" className="field-error">{errors.products}</p>}

          {/* ── List: ten a page. The panel clips; nothing inside scrolls. ── */}
          <div className="adm-panel">
            <div className="adm-head grid-cols-[minmax(0,1fr)_auto_110px] max-sm:grid-cols-[minmax(0,1fr)_96px]">
              <span>{t("colProduct")}</span>
              <span className="text-end max-sm:hidden">{t("colPrice")}</span>
              <span className="text-center">{t("colPercent")}</span>
            </div>
            {pageRows.map((product) => {
              const text = percents[product.id] ?? "";
              const ok = validPercent(text);
              return (
                <div key={product.id} className="adm-row grid-cols-[minmax(0,1fr)_auto_110px] max-sm:grid-cols-[minmax(0,1fr)_96px]">
                  <span className="grid min-w-0 gap-1">
                    <span className="truncate text-[14px] font-extrabold text-ox">
                      {product.name[lang]}
                      {!product.live && <span className="ms-2 status-pill bg-cream text-mut">{tc("draft")}</span>}
                    </span>
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="truncate text-[12px] font-semibold text-mut">{product.category[lang]}</span>
                      {product.badge && <BadgeChip small name={product.badge.name[lang]} tone={product.badge.tone} />}
                    </span>
                  </span>
                  <span className="text-end text-[13.5px] font-extrabold text-ox max-sm:hidden">
                    {ok ? (
                      <>
                        <s className="me-2 text-[12px] text-mut decoration-red">{formatAgorot(product.price, locale)}</s>
                        <span className="text-red">{formatAgorot(salePrice(product.price, Number(text)), locale)}</span>
                      </>
                    ) : (
                      formatAgorot(product.price, locale)
                    )}
                  </span>
                  <label className="flex items-center gap-1.5 rounded-full border-[3px] border-ox bg-white ps-3 pe-2">
                    <span className="sr-only">{t("percentFor", { name: product.name[lang] })}</span>
                    <input
                      value={text}
                      inputMode="numeric"
                      dir="ltr"
                      maxLength={2}
                      onChange={(e) => setPercents((p) => ({ ...p, [product.id]: e.target.value.replace(/[^\d٠-٩]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))) }))}
                      placeholder="—"
                      aria-invalid={Boolean(text) && !ok}
                      className={cn("w-full min-w-0 bg-transparent pt-2 pb-1.5 text-center text-[14px] font-extrabold outline-none", text && !ok && "text-red")}
                    />
                    <span className="text-[13px] font-extrabold text-mut">{locale === "ar" ? "٪" : "%"}</span>
                  </label>
                </div>
              );
            })}
            {shown.length === 0 && <p className="p-5 text-center text-[13.5px] font-bold text-body">{tc("noMatch")}</p>}
            {pages > 1 && (
              <Pagination
                label={`${t("range", {
                  from: formatNumber((current - 1) * PAGE_SIZE + 1, locale),
                  to: formatNumber(Math.min(current * PAGE_SIZE, shown.length), locale),
                  n: formatNumber(shown.length, locale),
                })} · ${tc("page")} ${formatNumber(current, locale)} ${tc("of")} ${formatNumber(pages, locale)}`}
                canPrev={current > 1}
                canNext={current < pages}
                onPrev={() => setPage(current - 1)}
                onNext={() => setPage(current + 1)}
                prevLabel={tc("prev")}
                nextLabel={tc("next")}
              />
            )}
          </div>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving.busy} className="btn btn-sm bg-red text-white sh-5 btn-lift disabled:opacity-70">
          {saving.busy ? tc("saving") : tc("saveChanges")}
        </button>
        <FormAlert message={saving.error} />
      </div>
    </form>
  );
}
