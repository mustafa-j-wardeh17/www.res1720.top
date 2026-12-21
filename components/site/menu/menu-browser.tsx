"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BADGE_TONE } from "@/lib/badges";
import type { Menu, Product } from "@/lib/types";
import { pickOptions, unitPrice } from "@/lib/product-options";
import { cn, formatNumber } from "@/lib/utils";
import { Price } from "@/components/site/price";
import { SearchIcon } from "@/components/ui/icons";
import { DashRule } from "@/components/site/primitives";
import { ProductBadge } from "@/components/site/product-badge";
import { ProductPhotos } from "@/components/site/product-photos";
import { LazyImage } from "@/components/site/lazy-image";
import { AddToCart } from "@/components/site/add-to-cart";
import { OptionPicker } from "@/components/site/menu/option-picker";

type SortKey = "feat" | "lo" | "hi" | "az";

const SORTS: SortKey[] = ["feat", "lo", "hi", "az"];

/**
 * Featured order, within a category: by badge, in the order the console lists
 * the badges in (best seller, new, extra hot to begin with), then the rest.
 */
const badgeRank = (product: Product) =>
  product.badge?.rank ?? Number.MAX_SAFE_INTEGER;

/**
 * The whole menu experience: search, category chips, sort, per-item options
 * and quantity steppers, and add-to-bag.
 *
 * What is for sale arrives as a prop from the server; everything here only
 * decides what to show of it.
 */
export function MenuBrowser({
  menu: { categories, products },
  searchPlaceholder,
  badge: badgeInLink = "",
  category: categoryInLink = "",
}: {
  menu: Menu;
  /** The owner's wording. It goes when the page heading is hidden; the search
      box itself always stays, on the built-in wording. */
  searchPlaceholder?: string;
  /** A badge's slug from the address (/menu?badge=new): only what wears it.
      The home page's sections link here. */
  badge?: string;
  /** A category's slug from the address (/menu?cat=chicken): the home page's
      category tiles link here. An unknown one opens everything. */
  category?: string;
}) {
  const t = useTranslations("menu");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";

  const [query, setQuery] = useState("");
  /** A category's slug, or "" for everything. */
  const [cat, setCat] = useState(() =>
    categories.some(({ slug }) => slug === categoryInLink) ? categoryInLink : "",
  );

  /** Picks a category and keeps the address in step, so a reload, the back
      button from checkout, or a shared link lands on the same shelf. */
  const pickCat = (slug: string) => {
    setCat(slug);
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set("cat", slug);
    else url.searchParams.delete("cat");
    window.history.replaceState(null, "", url);
  };

  // Arriving on a category from a link: its chip may sit past the edge of the
  // chip row on a phone, so bring it into view (the row only, not the page).
  const chips = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = chips.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chip || !cat) return;
    const r = row.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    row.scrollLeft += c.left + c.width / 2 - (r.left + r.width / 2);
    // Only on arrival: a tap on a chip leaves the row where the thumb put it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** A badge's slug, or "" for everything. */
  const [onlyBadge, setOnlyBadge] = useState(badgeInLink);
  const [sort, setSort] = useState<SortKey>("feat");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  /** Product id → chosen option ids. Untouched items stay on their defaults. */
  const [choices, setChoices] = useState<Record<string, string[]>>({});

  const catRank = useMemo(
    () => new Map(categories.map(({ slug }, i) => [slug, i])),
    [categories],
  );

  /** The badge being shown, as a product wears it. None for an unknown slug:
      an old link then simply opens the whole menu. */
  const badge = onlyBadge
    ? (products.find((p) => p.badge?.slug === onlyBadge)?.badge ?? null)
    : null;
  /** What the badge leaves; the category chips count within it. */
  const wearing = useMemo(
    () =>
      badge ? products.filter((p) => p.badge?.slug === badge.slug) : products,
    [badge, products],
  );

  const showEverything = () => {
    setOnlyBadge("");
    // Off the address too, so a reload or a shared link agrees.
    const url = new URL(window.location.href);
    url.searchParams.delete("badge");
    window.history.replaceState(null, "", url);
  };

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    let list = wearing.filter((p) => !cat || p.cat === cat);

    if (needle) {
      const catName = new Map(categories.map((c) => [c.slug, c.name]));
      list = list.filter((p) =>
        [p.name, p.desc, catName.get(p.cat)]
          .flatMap((text) => (text ? [text.en, text.ar] : []))
          .join(" ")
          .toLowerCase()
          .includes(needle),
      );
    }

    // Sorted by the default price, not the chosen one: picking a weight must
    // not make the card jump somewhere else on the page.
    const sorted = [...list];
    if (sort === "lo") sorted.sort((a, b) => unitPrice(a) - unitPrice(b));
    else if (sort === "hi") sorted.sort((a, b) => unitPrice(b) - unitPrice(a));
    else if (sort === "az")
      sorted.sort((a, b) => a.name[lang].localeCompare(b.name[lang], locale));
    else
      sorted.sort(
        (a, b) =>
          (catRank.get(a.cat) ?? 0) - (catRank.get(b.cat) ?? 0) ||
          badgeRank(a) - badgeRank(b) ||
          unitPrice(a) - unitPrice(b),
      );

    return sorted;
  }, [categories, wearing, cat, query, sort, lang, locale, catRank]);

  const about = categories.find(({ slug }) => slug === cat)?.desc[lang];

  const step = (id: string, delta: number) =>
    setQuantities((q) => ({ ...q, [id]: Math.max(1, (q[id] ?? 1) + delta) }));

  const resetFilters = () => {
    setQuery("");
    pickCat("");
    setSort("feat");
    if (onlyBadge) showEverything();
  };

  return (
    <>
      {/* ── Sticky filter bar ────────────────────────────────────────────── */}
      <section className="fade-cream-late py-[clamp(18px,2.4vw,30px)] dt:top-[92px] ">
        <div className="shell">
          <div className="grid gap-3 rounded-[28px] border-[5px] border-ox bg-cream2 p-3.5 sh-7">
            <div className="flex flex-wrap gap-3">
              <div className="flex min-w-0 flex-[1_1_240px] items-center gap-2.5 rounded-full border-4 border-ox bg-white px-[18px] py-2">
                <SearchIcon className="size-[19px] flex-none text-ox" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder || t("search")}
                  aria-label={t("search")}
                  className="min-w-0 flex-1 border-0 bg-transparent pt-1.5 pb-[3px] font-semibold outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={t("clearSearch")}
                    className="text-[18px] leading-none font-extrabold text-red"
                  >
                    ×
                  </button>
                )}
              </div>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label={t("sorts.feat")}
                className="field-select flex-[0_1_210px] rounded-full border-4 border-ox bg-yolk px-[18px] pt-3 pb-[9px] text-[13px] font-extrabold tracking-[0.1em] text-ox"
              >
                {SORTS.map((key) => (
                  <option key={key} value={key}>
                    {t(`sorts.${key}`)}
                  </option>
                ))}
              </select>
            </div>

            <div
              ref={chips}
              className="scrollbar-none flex gap-[9px] overflow-x-auto p-0.5"
            >
              {[
                { slug: "", label: t("all"), img: "" },
                ...categories.map(({ slug, name, img }) => ({
                  slug,
                  label: name[lang],
                  img,
                })),
              ].map(({ slug, label, img }) => {
                const on = cat === slug;
                const count = slug
                  ? wearing.filter((p) => p.cat === slug).length
                  : wearing.length;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => pickCat(slug)}
                    aria-pressed={on}
                    className={cn(
                      "flex flex-none items-center gap-2 rounded-full border-[3px] border-ox py-1 pe-[18px] text-[12px] font-extrabold tracking-[0.14em] whitespace-nowrap uppercase transition-transform duration-200 hover:-translate-y-0.5",
                      img ? "ps-1" : "ps-[18px]",
                      on ? "bg-ox text-cream" : "bg-cream2 text-ox",
                    )}
                  >
                    {img ? (
                      <LazyImage
                        src={img}
                        alt=""
                        width={30}
                        height={30}
                        spinner={false}
                        frameClassName="size-[30px] flex-none rounded-full bg-white"
                        className="size-[30px] rounded-full border-2 border-ox object-cover"
                      />
                    ) : (
                      // Keeps every chip as tall as the ones with a photo.
                      <span aria-hidden className="h-[30px]" />
                    )}
                    <span className="pt-[3px]">
                      {label}{" "}
                      <span className="opacity-60">
                        {formatNumber(count, locale)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── Results ─────────────────────────────────────────────────────── */}
      <section className="sec-b pt-[clamp(10px,2vw,24px)] menu-results">
        <div className="shell">
          {/* Outline only: the cards' h3s need an h2 above them. */}
          <h2 className="sr-only">{t("dishesHeading")}</h2>
          {about && (
            <p className="max-w-[620px] px-1 pb-3 text-[clamp(15px,1.4vw,18px)] font-semibold text-ox">
              {about}
            </p>
          )}
          <div className="flex items-center gap-3 px-1 pb-[clamp(18px,2vw,26px)]">
            {badge && (
              <button
                type="button"
                onClick={showEverything}
                aria-label={t("badgeClear", { name: badge.name[lang] })}
                className={cn(
                  "flex flex-none items-center gap-2 rounded-full border-[3px] border-ox py-1 ps-3.5 pe-1 text-[12px] font-extrabold tracking-[0.14em] uppercase sh-3 transition-transform duration-200 hover:-translate-y-0.5",
                  BADGE_TONE[badge.tone],
                )}
              >
                <span className="pt-[3px]">
                  {t("badgeOnly", { name: badge.name[lang] })}
                </span>
                <span
                  aria-hidden
                  className="grid size-[24px] place-items-center rounded-full bg-ox text-[15px] leading-none text-cream"
                >
                  ×
                </span>
              </button>
            )}
            <span
              aria-live="polite"
              className="flex-none text-[12px] font-extrabold tracking-[0.2em] text-ox opacity-70"
            >
              {formatNumber(visible.length, locale)} {t("count")}
            </span>
            <DashRule />
          </div>

          {visible.length === 0 ? (
            <div className="rounded-[32px] border-[5px] border-dashed border-ox bg-cream2 px-5 py-[clamp(40px,7vw,90px)] text-center">
              <p className="display text-[clamp(30px,5vw,58px)] leading-none text-red">
                {t("none")}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="btn mt-5 rounded-full bg-ox px-[26px] pt-3.5 pb-[11px] text-[13px] tracking-[0.14em] text-cream hover:bg-red"
              >
                {t("reset")}
              </button>
            </div>
          ) : (
            <ul className="pgrid">
              {visible.map((product) => {
                const name = product.name[lang];
                const qty = quantities[product.id] ?? 1;
                const picked = pickOptions(product, choices[product.id]);

                return (
                  <li key={product.id}>
                    <article className="card pcard card-hover">
                      <ProductBadge badge={product.badge} lang={lang} compact />

                      <ProductPhotos
                        images={product.images}
                        name={name}
                        sizes="(max-width: 640px) 46vw, 300px"
                        className="aspect-[1.1] max-sm:rounded-[14px] max-sm:border-[3px] sm:aspect-[1.2]"
                      />

                      <h3 className="display line-clamp-2 text-[17px] leading-[1.05] text-ox sm:text-[clamp(22px,2vw,29px)] sm:leading-[1.02]">
                        {name}
                      </h3>
                      <p className="line-clamp-2 text-[12px] leading-[1.4] font-medium text-body sm:line-clamp-none sm:min-h-[39px] sm:text-[13.5px] sm:leading-[1.45]">
                        {product.desc[lang]}
                      </p>

                      <OptionPicker
                        product={product}
                        picked={picked}
                        onPick={(next) =>
                          setChoices((c) => ({
                            ...c,
                            [product.id]: next.map((o) => o.id),
                          }))
                        }
                      />

                      {/* Price and quantity share a line; on a phone they
                          stack, the stepper as wide as the button under it. */}
                      <div className="mt-auto flex flex-col items-stretch gap-2 border-t-[3px] border-dashed border-ox/25 pt-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5 sm:pt-0.5">
                        <span className="display text-[21px] leading-none text-red sm:pt-2 sm:text-[29px]">
                          <Price
                            productId={product.id}
                            amount={unitPrice(product, picked)}
                            badge
                          />
                        </span>
                        <div className="flex items-center justify-between gap-0.5 rounded-full border-[3px] border-ox bg-white p-0.5 sm:mt-1.5 sm:justify-start sm:p-[3px]">
                          <button
                            type="button"
                            onClick={() => step(product.id, -1)}
                            aria-label={`${t("decrease")} — ${name}`}
                            className="size-8 rounded-full text-[18px] leading-none font-extrabold text-ox hover:bg-yolk sm:size-[30px]"
                          >
                            −
                          </button>
                          <span
                            aria-live="polite"
                            className="min-w-[22px] text-center text-[14px] font-extrabold sm:text-[15px]"
                          >
                            {formatNumber(qty, locale)}
                          </span>
                          <button
                            type="button"
                            onClick={() => step(product.id, 1)}
                            aria-label={`${t("increase")} — ${name}`}
                            className="size-8 rounded-full text-[18px] leading-none font-extrabold text-ox hover:bg-yolk sm:size-[30px]"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <AddToCart
                        product={product}
                        qty={qty}
                        options={picked}
                        tone="yolk"
                        compact
                        className="w-full"
                      />
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
