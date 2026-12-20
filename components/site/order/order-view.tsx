"use client";

import { useNow } from "@/components/clock";
import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { payByCard, payByCash } from "@/lib/actions/checkout";
import { formatAgorot } from "@/lib/money";
import { displayPhone } from "@/lib/phone";
import type { TrackedOrder } from "@/lib/orders/track";
import { useCustomer } from "@/lib/store/customer";
import { cn, formatNumber, formatOrderNo } from "@/lib/utils";
import { waLink } from "@/lib/whatsapp";
import { FormAlert } from "@/components/ui/field";
import { CardIcon, CashIcon, CheckIcon, WarningIcon, WhatsappIcon } from "@/components/ui/icons";
import { shopClock, shopDayLabel, TotalRow } from "@/components/site/checkout/parts";

const ACTIVE = ["new", "preparing", "outForDelivery", "ready"] as const;

/** How often to look for news, by what the order is waiting for. */
function pollEvery(order: TrackedOrder, since: number): number | null {
  if (order.status === "awaitingPayment") {
    return Date.now() - since < 10 * 60_000 ? 4_000 : 20_000;
  }
  if ((ACTIVE as readonly string[]).includes(order.status)) return 20_000;
  return null;
}

export function OrderView({
  order,
  token,
  fromPayment,
  whatsapp,
}: {
  order: TrackedOrder;
  token: string;
  fromPayment: boolean;
  whatsapp: string;
}) {
  const t = useTranslations("order");
  const te = useTranslations("checkout.errors");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const rememberOrder = useCustomer((s) => s.rememberOrder);
  const hydrated = useCustomer((s) => s.hydrated);
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  /** When this page was opened: it polls fast at first, then slower. */
  const opened = useRef(0);
  const now = useNow();

  // Opened on another phone? Then it belongs in this one's list too.
  useEffect(() => {
    if (!hydrated) return;
    rememberOrder({
      id: order.id,
      path: window.location.pathname,
      at: order.createdAt,
      total: order.money.total,
    });
  }, [hydrated, order.id, order.createdAt, order.money.total, rememberOrder]);

  // Keep the page current without anyone pressing refresh.
  useEffect(() => {
    if (!opened.current) opened.current = Date.now();
    const every = pollEvery(order, opened.current);
    if (every === null) return;
    let stopped = false;
    const timer = window.setInterval(async () => {
      if (document.hidden || stopped) return;
      try {
        const response = await fetch(`/api/orders/${token}`, { cache: "no-store" });
        if (!response.ok) return;
        const news = (await response.json()) as { version?: string };
        if (news.version && news.version !== order.version) router.refresh();
      } catch {
        // Offline for a moment: the next tick tries again.
      }
    }, every);
    const onShow = () => !document.hidden && router.refresh();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [order, token, router]);

  const pay = (how: "card" | "cash") =>
    startTransition(async () => {
      setError(undefined);
      try {
        const result = how === "card" ? await payByCard(token) : await payByCash(token);
        if (!result.ok) {
          setError(result.error === "paid" || result.error === "closed" ? t(`errors.${result.error}`) : te(result.error));
          router.refresh();
          return;
        }
        if (result.redirect) window.location.assign(result.redirect);
        else router.refresh();
      } catch {
        setError(te("server"));
      }
    });

  const delivery = order.type === "delivery";
  const steps = delivery
    ? (["new", "preparing", "outForDelivery", "completed"] as const)
    : (["new", "preparing", "ready", "completed"] as const);
  const reached = (steps as readonly string[]).indexOf(order.status);
  const awaiting = order.status === "awaitingPayment";
  const cancelled = order.status === "cancelled";
  const headline = awaiting
    ? order.lastPayment === "failed" ? t("head.payFailed") : t("head.awaiting")
    : t(`head.${order.status === "completed" ? (delivery ? "delivered" : "pickedUp") : order.status}`);
  const message = (text: string) =>
    waLink(whatsapp, `${t("waAbout", { n: formatOrderNo(order.id, locale) })}\n${text}`);

  return (
    <div className="grid gap-[clamp(16px,2.2vw,24px)]">
      {/* ── Status ──────────────────────────────────────────────────── */}
      <div
        className={cn(
          "grid gap-4 rounded-[30px] border-[5px] border-ox p-[clamp(18px,3vw,32px)] sh-10",
          cancelled ? "bg-white" : awaiting ? "bg-yolk" : "bg-cream2",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="kicker bg-ox text-cream">
            {t("number", { n: formatOrderNo(order.id, locale) })}
          </span>
          <span className="text-[13px] font-bold text-body">
            {shopDayLabel(Date.parse(order.createdAt), now, locale, { today: t("today"), tomorrow: t("tomorrow") })}{" "}
            · {shopClock(Date.parse(order.createdAt), locale)}
          </span>
        </div>
        <h1 className="display text-[clamp(34px,5vw,60px)] leading-[0.95] text-ox" aria-live="polite">
          {headline}
        </h1>

        {fromPayment && order.paymentStatus === "paid" && !awaiting && (
          <p className="flex items-center gap-2 text-[15px] font-extrabold text-grass">
            <CheckIcon className="size-5" /> {t("paidNow")}
          </p>
        )}

        {!awaiting && !cancelled && (
          <ol className="grid grid-cols-4 gap-2" aria-label={t("progress")}>
            {steps.map((step, i) => (
              <li key={step} className="grid gap-2" aria-current={i === reached ? "step" : undefined}>
                <span
                  className={cn(
                    "h-2.5 rounded-full border-2 border-ox",
                    i < reached || order.status === "completed" ? "bg-ox" : i === reached ? "meter-busy overflow-hidden bg-red" : "bg-white",
                  )}
                >
                  {i === reached && order.status !== "completed" && <span className="block h-full" />}
                </span>
                <span className={cn("text-[12px] leading-tight font-extrabold", i <= reached ? "text-ox" : "text-mut")}>
                  {t(`steps.${step === "completed" ? (delivery ? "delivered" : "pickedUp") : step}`)}
                </span>
              </li>
            ))}
          </ol>
        )}

        {cancelled && (
          <p className="text-[15px] font-semibold text-body">
            {order.paymentStatus === "failed" ? t("expired") : t("cancelled")}
          </p>
        )}

        {/* ── Paying ──────────────────────────────────────────────────── */}
        {awaiting && (
          <div className="grid gap-3">
            <p className="text-[15px] leading-snug font-semibold text-body">
              {order.lastPayment === "failed" ? t("payFailedSub") : t("awaitingSub")}
            </p>
            {order.payBy && (
              <p className="text-[13px] font-bold text-ox">
                {t("holdUntil", { time: shopClock(Date.parse(order.payBy), locale) })}
              </p>
            )}
            <div className="flex flex-wrap gap-2.5">
              {order.canPayCard && (
                <button type="button" disabled={busy} onClick={() => pay("card")} className="btn btn-md bg-red text-white sh-4 btn-lift disabled:opacity-60">
                  <CardIcon className="size-5" />
                  {t("payCard", { total: formatAgorot(order.money.total, locale) })}
                </button>
              )}
              {order.canPayCash && (
                <button type="button" disabled={busy} onClick={() => pay("cash")} className="btn btn-md border-[3px] border-ox bg-white text-ox disabled:opacity-60">
                  <CashIcon className="size-5" />
                  {delivery ? t("payCash") : t("payCashPickup")}
                </button>
              )}
            </div>
            <FormAlert message={error} />
          </div>
        )}
      </div>

      {/* ── What was ordered ──────────────────────────────────────── */}
      <div className="grid items-start gap-[clamp(16px,2.2vw,24px)] dt:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid gap-3 rounded-[28px] border-[5px] border-ox bg-white p-[clamp(16px,2.4vw,26px)] sh-8">
          <h2 className="display text-[26px] leading-none text-ox">{t("itemsT")}</h2>
          <ul className="grid gap-2.5">
            {order.items.map((item, i) => (
              <li key={i} className="flex items-start justify-between gap-3 text-[14.5px]">
                <span className="min-w-0">
                  <span className="font-extrabold text-ox">
                    {formatNumber(item.qty, locale)}× {item.name[lang]}
                  </span>
                  {item.options[lang] && <span className="block text-[12.5px] font-semibold text-body">{item.options[lang]}</span>}
                </span>
                <span className="flex flex-none flex-col items-end font-extrabold text-ox">
                  {formatAgorot(item.total, locale)}
                  {item.percent > 0 && (
                    <s className="text-[11.5px] text-mut decoration-red decoration-2">{formatAgorot(item.unit * item.qty, locale)}</s>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="rule-dash opacity-30" />
          <TotalRow label={t("subtotal")} value={formatAgorot(order.money.subtotal, locale)} />
          {order.money.productDiscount > 0 && (
            <TotalRow tone="save" label={t("productSavings")} value={`−${formatAgorot(order.money.productDiscount, locale)}`} />
          )}
          {order.money.orderDiscount > 0 && (
            <TotalRow
              tone="save"
              label={order.money.orderDiscountSource === "customer" ? t("perkLine") : t("offerLine")}
              value={`−${formatAgorot(order.money.orderDiscount, locale)}`}
            />
          )}
          {delivery && (
            <TotalRow
              label={t("deliveryFee")}
              value={order.money.deliveryFee === 0 ? <span className="text-grass">{t("free")}</span> : formatAgorot(order.money.deliveryFee, locale)}
              was={order.money.deliveryWaived ? formatAgorot(order.money.deliveryWaived, locale) : undefined}
            />
          )}
          <div className="flex items-baseline justify-between border-t-[4px] border-ox pt-3">
            <span className="display text-[24px] text-ox">{t("total")}</span>
            <span className="display text-[32px] leading-none text-red">{formatAgorot(order.money.total, locale)}</span>
          </div>
        </div>

        <div className="grid gap-3 rounded-[28px] border-[5px] border-ox bg-cream2 p-[clamp(16px,2.4vw,26px)] sh-8">
          <h2 className="display text-[26px] leading-none text-ox">{t("detailsT")}</h2>
          <dl className="grid gap-3 text-[14px]">
            <Detail label={delivery ? t("deliverTo") : t("pickupFrom")}>
              {delivery ? (
                <>
                  {order.area && <span className="block font-extrabold">{order.area[lang]}</span>}
                  <span className="break-words">{order.address}</span>
                </>
              ) : order.branch ? (
                <>
                  <span className="block font-extrabold">{order.branch.name[lang]}</span>
                  {order.branch.address[lang] && <span className="break-words">{order.branch.address[lang]}</span>}
                </>
              ) : (
                t("pickupShop")
              )}
            </Detail>
            {delivery && order.branch && (
              <Detail label={t("branch")}>
                <span className="font-extrabold">{order.branch.name[lang]}</span>
              </Detail>
            )}
            {order.branch?.phone && (
              <Detail label={t("branchPhone")}>
                <a href={`tel:${order.branch.phone.replace(/[^\d+]/g, "")}`} dir="ltr" className="font-extrabold underline decoration-red decoration-2 underline-offset-4">
                  {order.branch.phone}
                </a>
              </Detail>
            )}
            <Detail label={t("when")}>
              {order.scheduledFor
                ? `${shopDayLabel(Date.parse(order.scheduledFor), now, locale, { today: t("today"), tomorrow: t("tomorrow") })} — ${shopClock(Date.parse(order.scheduledFor), locale)}`
                : t("asap")}
            </Detail>
            <Detail label={t("payment")}>
              <span className="inline-flex flex-wrap items-center gap-2">
                {order.paymentMethod === "card" ? t("byCard") : delivery ? t("byCash") : t("byCashPickup")}
                <span
                  className={cn(
                    "status-pill",
                    order.paymentStatus === "paid" ? "bg-mint text-ox" : order.paymentStatus === "failed" ? "bg-white text-red" : "bg-yolk text-ox",
                  )}
                >
                  {t(`paid.${order.paymentStatus}`)}
                </span>
              </span>
            </Detail>
            <Detail label={t("contact")}>
              {order.name} · <span dir="ltr">{displayPhone(order.phone, locale)}</span>
            </Detail>
            {order.notes && <Detail label={t("notes")}>{order.notes}</Detail>}
          </dl>
          <a
            href={message("")}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-md mt-1 bg-wa text-wa-ink"
          >
            <WhatsappIcon className="size-5" />
            {t("help")}
          </a>
          {awaiting && order.lastPayment === "pending" && (
            <p className="flex items-start gap-2 text-[12.5px] font-semibold text-body">
              <WarningIcon className="mt-px size-4 flex-none text-amber" />
              {t("paidButWaiting")}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="field-label">{label}</dt>
      <dd className="font-semibold text-ox">{children}</dd>
    </div>
  );
}
