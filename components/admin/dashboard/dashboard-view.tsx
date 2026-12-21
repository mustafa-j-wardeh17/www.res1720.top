"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { MenuSummary } from "@/lib/data/catalogue";
import type { OrderStats } from "@/lib/data/orders";
import { formatAgorot } from "@/lib/money";
import { cn, formatDate, formatNumber, localizeDigits, formatOrderNo } from "@/lib/utils";
import { ArrowIcon, BellIcon, PencilIcon, PlusIcon, StoreIcon } from "@/components/ui/icons";
import { useCan, useCurrentUser } from "@/components/admin/current-user";
import { MeterBar, MeterTrack, PageHead } from "@/components/admin/ui";
import { StatusChip } from "@/components/admin/orders/order-parts";
import type { FunnelView } from "@/lib/funnel";
import { FunnelCard } from "./funnel-card";

/** Bar heights for a week of numbers: the biggest day is full height. */
const bars = (values: number[]) => {
  const top = Math.max(1, ...values);
  return values.map((v) => Math.max(6, Math.round((v / top) * 100)));
};

/** `+12%`, `−3%`, or `—` when there is nothing to compare with. */
const deltaLabel = (delta: number | null) =>
  delta === null ? "—" : `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${Math.abs(delta)}%`;
const deltaTone = (delta: number | null) =>
  delta === null || delta === 0 ? "bg-cream text-ox" : delta > 0 ? "bg-grass text-ox" : "bg-red text-white";

/**
 * The front page of the console. Each card belongs to one part of it, and only
 * shows to people who may open that part.
 */
export function DashboardView({
  menu,
  orders,
  branch,
  funnel = null,
}: {
  /** Null for someone who may not see the products. */
  menu: MenuSummary | null;
  /** Null for someone who may not see the orders. */
  orders: OrderStats | null;
  /** The one branch the numbers are for, or null for all of theirs. */
  branch: number | null;
  /** The way to an order, site-wide; null for someone who may not see orders. */
  funnel?: FunnelView | null;
}) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";

  const user = useCurrentUser();
  const can = useCan();
  const seesOrders = orders !== null;
  const editsProducts = can("products", "edit");
  const branches = orders?.branches ?? [];
  const manyBranches = branches.length > 1;
  /** Orders links keep the branch picked here. */
  const ordersHref = (tab?: string) => {
    const query = new URLSearchParams({
      ...(tab && { tab }),
      ...(branch && { branch: String(branch) }),
    }).toString();
    return `/dashboard/orders${query ? `?${query}` : ""}`;
  };

  const kpis = [
    {
      shown: seesOrders,
      label: t("dash.k1"),
      value: formatNumber(orders?.ordersToday ?? 0, locale),
      delta: deltaLabel(orders?.ordersDelta ?? null),
      card: "bg-yolk",
      value_: "text-ox",
      pill: deltaTone(orders?.ordersDelta ?? null),
      bars: bars(orders?.week.map((d) => d.orders) ?? []),
    },
    {
      shown: seesOrders,
      label: t("dash.k2"),
      value: formatAgorot(orders?.revenueToday ?? 0, locale),
      delta: deltaLabel(orders?.revenueDelta ?? null),
      card: "bg-cream2",
      value_: "text-red",
      pill: deltaTone(orders?.revenueDelta ?? null),
      bars: bars(orders?.week.map((d) => d.revenue) ?? []),
    },
    {
      shown: menu !== null,
      label: t("dash.k3"),
      value: formatNumber(menu?.live ?? 0, locale),
      delta: t("dash.drafts", {
        count: menu?.draft ?? 0,
        n: formatNumber(menu?.draft ?? 0, locale),
      }),
      card: "bg-cream2",
      value_: "text-ox",
      pill: "bg-yolk text-ox",
      // How much of the menu is out there, since nothing records its past.
      share: menu && (menu.live / Math.max(1, menu.live + menu.draft)) * 100,
    },
    {
      shown: seesOrders,
      label: t("dash.k4"),
      value: formatAgorot(orders?.averageTicket ?? 0, locale),
      delta: t("dash.days30"),
      card: "bg-cream2",
      value_: "text-ox",
      pill: "bg-cream text-ox",
      share: 100,
    },
  ].filter((kpi) => kpi.shown);

  const actions = [
    {
      shown: can("categories", "write"),
      href: "/dashboard/create-product-category",
      label: t("cats.newBtn"),
      tone: "bg-yolk",
    },
    {
      shown: menu !== null,
      href: "/dashboard/products",
      label: t("dash.qProds"),
      tone: "bg-cream",
    },
    {
      shown: can("categories", "read"),
      href: "/dashboard/product-categories",
      label: t("dash.qCats"),
      tone: "bg-cream",
    },
    {
      shown: can("customization", "read"),
      href: "/dashboard/customization",
      label: t("nav.cust"),
      tone: "bg-cream",
    },
  ].filter((action) => action.shown);

  return (
    <div className="grid gap-[clamp(16px,2vw,24px)]">
      <PageHead
        title={t("dash.t")}
        subtitle={
          seesOrders ? t("dash.sub") : t("dash.hello", { name: user.name[lang] })
        }
        actions={
          <>
            <div className="flex items-center gap-2.5 rounded-full border-[3px] border-ox bg-cream2 px-4 pt-[11px] pb-2 text-[12px] font-extrabold tracking-[0.1em] text-ox sh-3">
              <span aria-hidden className="size-2 rounded-full bg-grass" />
              {formatDate(orders?.today ?? new Date().toISOString(), locale)}
            </div>
            {can("products", "write") && (
              <Link
                href="/dashboard/create-product"
                className="btn btn-sm bg-red text-white sh-5 btn-lift"
              >
                <PlusIcon />
                {t("prods.newBtn")}
              </Link>
            )}
          </>
        }
      />

      {/* ── One branch, or all of them ─────────────────────────────────── */}
      {manyBranches && (
        <nav aria-label={t("dash.branchPick")} className="flex flex-wrap gap-[7px]">
          <Link
            href="/dashboard"
            aria-current={branch === null ? "page" : undefined}
            className={cn("chip", branch === null ? "bg-ox text-cream" : "bg-cream2 text-ox")}
          >
            {t("dash.allBranches")}
          </Link>
          {branches.map((b) => (
            <Link
              key={b.id}
              href={`/dashboard?branch=${b.id}`}
              aria-current={branch === b.id ? "page" : undefined}
              className={cn(
                "chip",
                branch === b.id ? "bg-ox text-cream" : "bg-cream2 text-ox",
                !b.active && "opacity-60",
              )}
            >
              {b.name[lang]}
              {b.waiting > 0 && (
                <span className="ms-1.5 rounded-full bg-red px-1.5 text-white">
                  {formatNumber(b.waiting, locale)}
                </span>
              )}
            </Link>
          ))}
        </nav>
      )}

      {kpis.length === 0 && actions.length === 0 && (
        <div className="rounded-3xl border-4 border-dashed border-ox bg-cream2 px-5 py-[52px] text-center">
          <p className="display text-[32px] leading-none text-ox">
            {t("dash.emptyT")}
          </p>
          <p className="mx-auto mt-3 max-w-[460px] text-[14.5px] leading-relaxed font-semibold text-body">
            {t("dash.emptySub")}
          </p>
        </div>
      )}

      {orders && orders.waiting > 0 && (
        <Link
          href={ordersHref("new")}
          className="flex flex-wrap items-center gap-3 rounded-3xl border-4 border-ox bg-yolk p-4 sh-6 transition-transform hover:-translate-y-1"
        >
          <span className="grid size-11 place-items-center rounded-full bg-red text-white">
            <BellIcon className="origin-top animate-[wiggle_1s_ease-in-out_2]" />
          </span>
          <span className="display flex-1 text-[clamp(22px,2.4vw,30px)] leading-none text-ox">
            {t("dash.waiting", { count: orders.waiting, n: formatNumber(orders.waiting, locale) })}
          </span>
          <span className="btn btn-sm bg-ox text-cream">
            {t("dash.open")}
            <ArrowIcon className="size-4 rtl:-scale-x-100" />
          </span>
        </Link>
      )}

      {/* ── KPI tiles ───────────────────────────────────────────────────── */}
      {kpis.length > 0 && (
        <div className="grid gap-[clamp(14px,1.6vw,20px)] [grid-template-columns:repeat(auto-fit,minmax(228px,1fr))]">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className={cn(
                "grid gap-3 rounded-3xl border-4 border-ox p-5 sh-6 transition-transform duration-250 hover:-translate-y-[5px]",
                kpi.card,
              )}
            >
              <div className="flex items-center justify-between gap-2.5">
                <span className="text-[11px] font-extrabold tracking-[0.2em] text-ox">
                  {kpi.label}
                </span>
                <span
                  dir={kpi.bars && "ltr"}
                  className={cn(
                    "rounded-full border-2 border-ox px-[9px] pt-1 pb-0.5 text-[11px] font-extrabold tracking-[0.06em]",
                    kpi.pill,
                  )}
                >
                  {/* A stat the owner reads, not a reference code: the ID column
                      stays Western because it is typed back into a search box,
                      but "+١٢%" belongs beside the "٤٨" it is describing. */}
                  {localizeDigits(kpi.delta, locale)}
                </span>
              </div>
              <div
                className={cn(
                  "display text-[clamp(34px,3.6vw,48px)] leading-[0.9]",
                  kpi.value_,
                )}
              >
                {kpi.value}
              </div>
              {kpi.bars ? (
                <div aria-hidden className="flex h-[34px] items-end gap-1">
                  {kpi.bars.map((height, i, { length }) => (
                    <MeterBar
                      key={i}
                      height={height}
                      className={i === length - 1 ? "bg-ox" : "bg-ox/32"}
                    />
                  ))}
                </div>
              ) : (
                <div aria-hidden className="grid h-[34px] items-end">
                  <MeterTrack percent={kpi.share ?? 0} barClassName="bg-grass" />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── The way to an order ─────────────────────────────────────────── */}
      {funnel && branch === null && <FunnelCard funnel={funnel} />}

      {/* ── Today, branch by branch ────────────────────────────────────── */}
      {manyBranches && branch === null && (
        <div className="adm-panel sh-7">
          <div className="border-b-4 border-ox bg-cream px-5 py-[18px]">
            <div className="display text-[26px] leading-none text-ox">{t("dash.branchesT")}</div>
            <div className="mt-[5px] text-[12.5px] font-semibold text-body">{t("dash.branchesSub")}</div>
          </div>
          <div className="overflow-x-auto px-2 pt-1.5 pb-3">
            <div className="min-w-[560px]">
              <div className="grid grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] gap-2.5 px-3 pt-3 pb-2.5 text-[10.5px] font-extrabold tracking-[0.16em] text-mut">
                <span>{t("dash.cBranch")}</span>
                <span>{t("dash.cWaiting")}</span>
                <span>{t("dash.cCooking")}</span>
                <span>{t("dash.cOrdersToday")}</span>
                <span>{t("dash.cRevenueToday")}</span>
              </div>
              {branches.map((b) => (
                <Link
                  key={b.id}
                  href={`/dashboard?branch=${b.id}`}
                  className="grid grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] items-center gap-2.5 border-t-2 border-dashed border-ox/22 p-3 transition-colors hover:bg-cream"
                >
                  <span className="flex min-w-0 items-center gap-2 text-[13.5px] font-extrabold text-ox">
                    <StoreIcon className="size-4 flex-none text-red" />
                    <span className="truncate">{b.name[lang]}</span>
                    {!b.active && <span className="status-pill bg-cream text-mut">{t("dash.closed")}</span>}
                  </span>
                  <span className={cn("text-[14px] font-extrabold", b.waiting > 0 ? "text-red" : "text-mut")}>
                    {formatNumber(b.waiting, locale)}
                  </span>
                  <span className="text-[14px] font-bold text-ox">{formatNumber(b.inProgress, locale)}</span>
                  <span className="text-[14px] font-bold text-ox">{formatNumber(b.orders, locale)}</span>
                  <span className="text-[14px] font-extrabold text-ox">{formatAgorot(b.revenue, locale)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Orders + side rail ──────────────────────────────────────────── */}
      <div className="grid gap-[clamp(16px,2vw,22px)] [grid-template-columns:repeat(auto-fit,minmax(330px,1fr))]">
        {orders && (
          <div className="adm-panel sh-7 col-span-2 min-w-0 self-start max-[1100px]:col-span-1">
            <div className="flex items-center justify-between gap-3.5 border-b-4 border-ox bg-cream px-5 py-[18px]">
              <div>
                <div className="display text-[26px] leading-none text-ox">
                  {t("dash.ordersT")}
                </div>
                <div className="mt-[5px] text-[12.5px] font-semibold text-body">
                  {t("dash.ordersSub")}
                </div>
              </div>
              <Link
                href={ordersHref()}
                className="text-[11.5px] font-extrabold tracking-[0.14em] text-red hover:text-ox"
              >
                {t("c.viewAll")}
              </Link>
            </div>

            <div className="overflow-x-auto px-2 pt-1.5 pb-3">
              <div className="min-w-[520px]">
                <div className="cols-orders grid gap-2.5 px-3 pt-3 pb-2.5 text-[10.5px] font-extrabold tracking-[0.16em] text-mut">
                  <span>{t("dash.cOrder")}</span>
                  <span>{t("dash.cCust")}</span>
                  <span>{t("dash.cItems")}</span>
                  <span>{t("dash.cTotal")}</span>
                  <span>{t("dash.cState")}</span>
                </div>

                {orders.recent.map((order) => (
                  <Link
                    key={order.id}
                    href={`/dashboard/orders/${order.id}`}
                    className="cols-orders grid items-center gap-2.5 border-t-2 border-dashed border-ox/22 p-3 transition-colors hover:bg-cream"
                  >
                    <span className="text-[12.5px] font-extrabold text-ox">
                      #{formatOrderNo(order.id, locale)}
                    </span>
                    <span className="grid min-w-0">
                      <span className="truncate text-[13.5px] font-bold text-ox">
                        {order.name}
                      </span>
                      <span className="text-[11.5px] font-semibold text-mut">
                        {manyBranches && branch === null && order.branch && (
                          <span className="font-extrabold text-red">{order.branch.name[lang]} · </span>
                        )}
                        {order.type === "delivery"
                          ? (order.area?.[lang] ?? t("orders.delivery"))
                          : t("orders.pickup")}
                      </span>
                    </span>
                    <span className="text-[12.5px] font-semibold text-body">
                      {formatNumber(order.items, locale)} {t("dash.itemsN")}
                    </span>
                    <span className="text-[13.5px] font-extrabold text-ox">
                      {formatAgorot(order.total, locale)}
                    </span>
                    <StatusChip status={order.status} type={order.type} />
                  </Link>
                ))}
                {orders.recent.length === 0 && (
                  <p className="border-t-2 border-dashed border-ox/22 px-3 py-8 text-center text-[14px] font-bold text-body">
                    {t("dash.noOrders")}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* A column beside the orders; without them its cards share the row. */}
        <div
          className={
            seesOrders
              ? "grid min-w-0 content-start gap-[clamp(16px,2vw,22px)]"
              : "contents"
          }
        >
          {/* Written but not published: what is left to finish. */}
          {menu && menu.drafts.length > 0 && (
            <div className="rounded-[26px] border-4 border-ox bg-cream2 p-[18px] sh-7">
              <div className="display text-[24px] leading-none text-ox">
                {t("dash.draftsT")}
              </div>
              <p className="mt-1.5 mb-3.5 text-[12.5px] font-semibold text-body">
                {t("dash.draftsSub")}
              </p>
              <ul className="grid gap-2">
                {menu.drafts.map(({ id, slug, name }) => (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-2.5 rounded-2xl border-[3px] border-ox bg-cream px-3 py-2"
                  >
                    <span className="min-w-0 truncate pt-0.5 text-[13px] font-bold text-ox">
                      {name[lang]}
                    </span>
                    {editsProducts && (
                      <Link
                        href={`/dashboard/products/${slug}/edit`}
                        aria-label={`${t("c.edit")}: ${name[lang]}`}
                        className="icon-btn flex-none bg-yolk text-ox hover:bg-ox hover:text-yolk"
                      >
                        <PencilIcon />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Quick actions */}
          {actions.length > 0 && (
            <div className="rounded-[26px] border-4 border-ox bg-cream2 p-[18px] sh-7">
              <div className="display mb-3.5 text-[24px] leading-none text-ox">
                {t("dash.quickT")}
              </div>
              <div className="grid gap-2.5">
                {actions.map((action) => (
                  <Link
                    key={action.href}
                    href={action.href}
                    className={cn(
                      "flex items-center justify-between gap-2.5 rounded-2xl border-[3px] border-ox px-[15px] pt-3.5 pb-[11px] text-[12.5px] font-extrabold tracking-[0.1em] text-ox sh-4 transition-transform duration-200 hover:-translate-y-[3px]",
                      action.tone,
                    )}
                  >
                    {action.label}
                    <ArrowIcon className="size-4 rtl:-scale-x-100" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
