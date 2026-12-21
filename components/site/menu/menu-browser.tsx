"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BADGE_TONE } from "@/lib/badges";
import type { Menu, MenuCategory, Product } from "@/lib/types";
import { pickOptions, unitPrice } from "@/lib/product-options";
import { cn, formatNumber } from "@/lib/utils";
import { Price } from "@/components/site/price";
import { SearchIcon } from "@/components/ui/icons";
import { DashRule } from "@/components/site/primitives";
import { ProductBadge } from "@/components/site/product-badge";
import { ProductPhotos } from "@/components/site/product-photos";
import { ProductOpen } from "@/components/site/product-open";
import { LazyImage } from "@/components/site/lazy-image";
import { AddToCart } from "@/components/site/add-to-cart";
import { QuickAdd } from "@/components/site/quick-add";
import { useMotion } from "@/components/site/motion-provider";
import { OptionPicker } from "@/components/site/menu/option-picker";

type SortKey = "feat" | "lo" | "hi" | "az";

const SORTS: SortKey[] = ["feat", "lo", "hi", "az"];

/**
 * Featured order, within a category: by badge, in the order the console lists
 * the badges in (best seller, new, extra hot to begin with), then the rest.
 */
const badgeRank = (product: Product) =>
  product.badge?.rank ?? Number.MAX_SAFE_INTEGER;

/** The section of a category, as the chips and the address name it. */
const sectionId = (slug: string) => `cat-${slug}`;

/**
 * The whole menu: every category as its own section, one after another, with
 * a row of category chips that stays under the header while the page scrolls,
 * marks the section in view, and jumps to any other. Search, sort and a
 * badge (/menu?badge=new) narrow every section at once; a section with
 * nothing left in it steps aside.
 *
 * A card opens the dish's sheet (product-sheet.tsx). Below 640px the card is
 * the dish and a round "+"; from there up it carries its choices, a quantity
 * and the add button too.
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
  /** A category's slug from the address (/menu?cat=chicken): the page opens
      on its section. The home page's category tiles link here. */
  category?: string;
}) {
  const t = useTranslations("menu");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const { scrollTo } = useMotion();

  const [query, setQuery] = useState("");
  /** A badge's slug, or "" for everything. */
  const [onlyBadge, setOnlyBadge] = useState(badgeInLink);
  const [sort, setSort] = useState<SortKey>("feat");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  /** Product id → chosen option ids. Untouched items stay on their defaults. */
  const [choices, setChoices] = useState<Record<string, string[]>>({});

  /** The badge being shown, as a product wears it. None for an unknown slug:
      an old link then simply opens the whole menu. */
  const badge = onlyBadge
    ? (products.find((p) => p.badge?.slug === onlyBadge)?.badge ?? null)
    : null;

  const showEverything = () => {
    setOnlyBadge("");
    // Off the address too, so a reload or a shared link agrees.
    const url = new URL(window.location.href);
    url.searchParams.delete("badge");
    window.history.replaceState(null, "", url);
  };

  /** Every category with what is left of it, in the owner's order. */
  const sections = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const catName = new Map(categories.map((c) => [c.slug, c.name]));

    const list = products.filter(
      (p) =>
        (!badge || p.badge?.slug === badge.slug) &&
        (!needle ||
          [p.name, p.desc, catName.get(p.cat)]
            .flatMap((text) => (text ? [text.en, text.ar] : []))
            .join(" ")
            .toLowerCase()
            .includes(needle)),
    );

    // Sorted by the default price, not the chosen one: picking a weight must
    // not make the card jump somewhere else on the page.
    const sorted = [...list];
    if (sort === "lo") sorted.sort((a, b) => unitPrice(a) - unitPrice(b));
    else if (sort === "hi") sorted.sort((a, b) => unitPrice(b) - unitPrice(a));
    else if (sort === "az")
      sorted.sort((a, b) => a.name[lang].localeCompare(b.name[lang], locale));
    else
      sorted.sort(
        (a, b) => badgeRank(a) - badgeRank(b) || unitPrice(a) - unitPrice(b),
      );

    return categories.map((category) => ({
      category,
      items: sorted.filter((p) => p.cat === category.slug),
    }));
  }, [categories, products, badge, query, sort, lang, locale]);

  const shown = useMemo(() => sections.filter((s) => s.items.length > 0), [sections]);
  const total = shown.reduce((n, s) => n + s.items.length, 0);

  /* ── Sticky chips and the section in view ─────────────────────────────── */
  const bar = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(
    categories.some(({ slug }) => slug === categoryInLink)
      ? categoryInLink
      : (categories[0]?.slug ?? ""),
  );

  /** Where a section's heading lands: just under the header and the chips,
      measured where the chips will be once stuck, not where they are now. At
      the top of the page they sit lower down, and a jump measured from there
      would leave the section at the bottom of the screen. */
  const offset = () => {
    const el = bar.current;
    if (!el) return 120;
    return (parseFloat(getComputedStyle(el).top) || 0) + el.offsetHeight + 12;
  };

  const jump = useCallback(
    (slug: string, smooth = true) => {
      const el = document.getElementById(sectionId(slug));
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY - offset();
      scrollTo(Math.max(0, top), { smooth });
    },
    [scrollTo],
  );

  const pickCat = (slug: string) => {
    setActive(slug);
    jump(slug);
    // In the address, so a reload or a shared link opens the same place.
    const url = new URL(window.location.href);
    url.searchParams.set("cat", slug);
    window.history.replaceState(null, "", url);
  };

  // Arriving from a category link (the home page's tiles): glide to its
  // section, as a chip does, once the page has settled: the fonts in, and the
  // route change done scrolling to the top. If the visitor scrolls first,
  // they have chosen where to be.
  useEffect(() => {
    if (!categoryInLink || !categories.some((c) => c.slug === categoryInLink)) return;
    let cancelled = false;
    let timer = 0;
    const stop = () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    const opts = { passive: true, once: true } as const;
    window.addEventListener("wheel", stop, opts);
    window.addEventListener("touchmove", stop, opts);
    window.addEventListener("keydown", stop, opts);
    const fonts = document.fonts?.ready ?? Promise.resolve();
    void fonts.then(() => {
      if (cancelled) return;
      timer = window.setTimeout(() => {
        if (cancelled) return;
        jump(categoryInLink, true);
        // Something above it may still have grown on the way (a late image):
        // once the glide is over, close what is left of the distance.
        timer = window.setTimeout(() => {
          const el = document.getElementById(sectionId(categoryInLink));
          if (!cancelled && el && Math.abs(el.getBoundingClientRect().top - offset()) > 2) {
            jump(categoryInLink, true);
          }
        }, 1150);
      }, 280);
    });
    return () => {
      stop();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", stop);
    };
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Which section is under the chips: the last one whose top has passed them.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      // Stuck under the header: fill the header's strip behind it, so the
      // page does not show through around the floating brand mark.
      const el = bar.current;
      if (el) {
        const stuck = el.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).top) + 1;
        if (stuck !== el.hasAttribute("data-stuck")) el.toggleAttribute("data-stuck", stuck);
      }
      const line = offset() + 8;
      let current = shown[0]?.category.slug ?? "";
      for (const { category } of shown) {
        const el = document.getElementById(sectionId(category.slug));
        if (el && el.getBoundingClientRect().top <= line) current = category.slug;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [shown]);

  // Keep the marked chip in view inside its row (the row only, not the page).
  useEffect(() => {
    const row = chips.current;
    const chip = row?.querySelector<HTMLElement>(`[data-cat="${active}"]`);
    if (!row || !chip) return;
    const r = row.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    row.scrollTo({
      left: row.scrollLeft + c.left + c.width / 2 - (r.left + r.width / 2),
      behavior: "smooth",
    });
  }, [active]);

  const step = (id: string, delta: number) =>
    setQuantities((q) => ({ ...q, [id]: Math.max(1, (q[id] ?? 1) + delta) }));

  const resetFilters = () => {
    setQuery("");
    setSort("feat");
    if (onlyBadge) showEverything();
  };

  return (
    <>
      {/* ── Search and sort ──────────────────────────────────────────────── */}
      <section className="pt-[clamp(16px,2.4vw,30px)]">
        <div className="shell">
          <div className="flex flex-wrap gap-2.5 sm:gap-3">
            <div className="flex min-w-0 flex-[1_1_220px] items-center gap-2.5 rounded-full border-4 border-ox bg-white px-[18px] py-1.5 shadow-[3px_4px_0_var(--color-ox)] focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-red">
              <SearchIcon className="size-[19px] flex-none text-ox" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder || t("search")}
                aria-label={t("search")}
                className="min-h-[38px] min-w-0 flex-1 border-0 bg-transparent pt-1.5 pb-[3px] font-semibold outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("clearSearch")}
                  className="-me-2 grid size-9 place-items-center text-[20px] leading-none font-extrabold text-red"
                >
                  ×
                </button>
              )}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label={t("sortBy")}
              className="field-select min-h-[50px] flex-[1_1_170px] rounded-full border-4 border-ox bg-yolk px-[18px] pt-3 pb-[9px] text-[13px] font-extrabold tracking-[0.08em] text-ox shadow-[3px_4px_0_var(--color-ox)] sm:flex-[0_1_220px]"
            >
              {SORTS.map((key) => (
                <option key={key} value={key}>
                  {t(`sorts.${key}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* ── Category chips: stay put under the header ─────────────────────── */}
      <div
        ref={bar}
        className="sticky top-[66px] z-[40] mt-3 bg-cream py-2.5 transition-shadow duration-200 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-[70px] before:bg-cream before:opacity-0 before:transition-opacity before:content-[''] data-[stuck]:shadow-[0_6px_14px_-8px_rgb(76_0_22/0.35)] data-[stuck]:before:opacity-100 dt:top-[92px] dt:before:h-[96px]"
      >
        <div className="shell">
          <nav
            ref={chips}
            aria-label={t("categories")}
            className="scrollbar-none -mx-(--shell-pad) flex gap-2 overflow-x-auto px-(--shell-pad) py-0.5"
          >
            {sections.map(({ category, items }) => (
              <Chip
                key={category.slug}
                category={category}
                count={items.length}
                lang={lang}
                locale={locale}
                on={active === category.slug}
                onPick={() => pickCat(category.slug)}
              />
            ))}
          </nav>
        </div>
      </div>

      {/* ── Every category ───────────────────────────────────────────────── */}
      <div className="sec-b menu-results pt-[clamp(12px,2vw,24px)]">
        <div className="shell">
          <h2 className="sr-only">{t("dishesHeading")}</h2>

          <div className="flex items-center gap-3 px-1 pb-[clamp(14px,2vw,22px)]">
            {badge && (
              <button
                type="button"
                onClick={showEverything}
                aria-label={t("badgeClear", { name: badge.name[lang] })}
                className={cn(
                  "flex min-h-9 flex-none items-center gap-2 rounded-full border-[3px] border-ox py-1 ps-3.5 pe-1 text-[12px] font-extrabold tracking-[0.14em] uppercase sh-3 transition-transform duration-200 hover:-translate-y-0.5",
                  BADGE_TONE[badge.tone],
                )}
              >
                <span className="pt-[3px]">
                  {t("badgeOnly", { name: badge.name[lang] })}
                </span>
                <span
                  aria-hidden
                  className="grid size-[26px] place-items-center rounded-full bg-ox text-[15px] leading-none text-cream"
                >
                  ×
                </span>
              </button>
            )}
            <span
              aria-live="polite"
              className="flex-none text-[12px] font-extrabold tracking-[0.2em] text-ox/80"
            >
              {formatNumber(total, locale)} {t("count")}
            </span>
            <DashRule />
          </div>

          {total === 0 ? (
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
            <div className="grid gap-[clamp(36px,5vw,64px)]">
              {shown.map(({ category, items }) => (
                <section
                  key={category.slug}
                  id={sectionId(category.slug)}
                  aria-labelledby={`${sectionId(category.slug)}-h`}
                >
                  <div className="mb-[clamp(16px,2vw,24px)] grid gap-1">
                    <div className="flex items-end gap-3">
                      <h3
                        id={`${sectionId(category.slug)}-h`}
                        className="display ink-fluid cast-5 text-[clamp(30px,4.4vw,54px)] leading-[0.95] text-yolk"
                      >
                        {category.name[lang]}
                      </h3>
                      <span className="mb-1 rounded-full border-[3px] border-ox bg-cream2 px-2.5 pt-1 pb-0.5 text-[12px] font-extrabold text-ox">
                        {formatNumber(items.length, locale)}
                      </span>
                    </div>
                    {category.desc[lang] && (
                      <p className="max-w-[620px] text-[clamp(14px,1.3vw,17px)] font-semibold text-body">
                        {category.desc[lang]}
                      </p>
                    )}
                  </div>

                  <ul className="pgrid">
                    {items.map((product) => {
                      const name = product.name[lang];
                      const qty = quantities[product.id] ?? 1;
                      const picked = pickOptions(product, choices[product.id]);

                      return (
                        <li key={product.id}>
                          <article className="card pcard card-hover">
                            <ProductBadge badge={product.badge} lang={lang} compact />

                            <ProductPhotos
                              open={product.id}
                              images={product.images}
                              name={name}
                              sizes="(max-width: 640px) 46vw, 300px"
                              className="aspect-[1.1] max-sm:rounded-[14px] max-sm:border-[3px] sm:aspect-[1.2]"
                            />

                            <h4 className="display line-clamp-2 text-[17px] leading-[1.05] text-ox sm:text-[clamp(22px,2vw,29px)] sm:leading-[1.02]">
                              <ProductOpen id={product.id}>{name}</ProductOpen>
                            </h4>
                            <p className="line-clamp-2 text-[12px] leading-[1.4] font-medium text-body sm:line-clamp-none sm:min-h-[39px] sm:text-[13.5px] sm:leading-[1.45]">
                              {product.desc[lang]}
                            </p>

                            {(product.optionGroups?.length ?? 0) > 0 && (
                              <div className="relative z-[2] grid gap-3 max-sm:hidden">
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
                              </div>
                            )}

                            {/* A phone: the price and a round "+". From 640px:
                                the price and a quantity, the button under them. */}
                            <div className="mt-auto flex items-center justify-between gap-2 sm:gap-2.5 sm:border-t-[3px] sm:border-dashed sm:border-ox/25 sm:pt-0.5">
                              <span className="display min-w-0 text-[20px] leading-none text-red sm:pt-2 sm:text-[29px]">
                                <Price
                                  productId={product.id}
                                  amount={unitPrice(product, picked)}
                                  badge
                                />
                              </span>
                              <QuickAdd product={product} className="sm:hidden" />
                              <div className="relative z-[2] mt-1.5 flex items-center gap-0.5 rounded-full border-[3px] border-ox bg-white p-[3px] max-sm:hidden">
                                <button
                                  type="button"
                                  onClick={() => step(product.id, -1)}
                                  aria-label={`${t("decrease")} — ${name}`}
                                  className="size-[34px] rounded-full text-[18px] leading-none font-extrabold text-ox hover:bg-yolk"
                                >
                                  −
                                </button>
                                <span
                                  aria-live="polite"
                                  className="min-w-[22px] text-center text-[15px] font-extrabold"
                                >
                                  {formatNumber(qty, locale)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => step(product.id, 1)}
                                  aria-label={`${t("increase")} — ${name}`}
                                  className="size-[34px] rounded-full text-[18px] leading-none font-extrabold text-ox hover:bg-yolk"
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
                              className="relative z-[2] w-full max-sm:hidden"
                            />
                          </article>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Chip({
  category: { slug, name, img },
  count,
  lang,
  locale,
  on,
  onPick,
}: {
  category: MenuCategory;
  count: number;
  lang: "en" | "ar";
  locale: string;
  on: boolean;
  onPick: () => void;
}) {
  const empty = count === 0;
  return (
    <button
      type="button"
      data-cat={slug}
      onClick={onPick}
      disabled={empty}
      aria-current={on ? "true" : undefined}
      className={cn(
        "flex min-h-11 flex-none items-center gap-2 rounded-full border-[3px] border-ox py-1 pe-4 text-[12px] font-extrabold tracking-[0.12em] whitespace-nowrap uppercase transition-[transform,background-color,color] duration-200 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-40",
        img ? "ps-1" : "ps-4",
        on ? "bg-ox text-cream shadow-[2px_3px_0_var(--color-red)]" : "bg-cream2 text-ox",
      )}
    >
      {img && (
        <LazyImage
          src={img}
          alt=""
          width={30}
          height={30}
          spinner={false}
          frameClassName="size-[30px] flex-none rounded-full bg-white"
          className="size-[30px] rounded-full border-2 border-ox object-cover"
        />
      )}
      <span className="pt-[3px]">
        {name[lang]} <span className={on ? "text-yolk" : "text-ox/70"}>{formatNumber(count, locale)}</span>
      </span>
    </button>
  );
}
