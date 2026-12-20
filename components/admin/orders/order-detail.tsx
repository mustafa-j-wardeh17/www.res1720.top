"use client";

import { useNow } from "@/components/clock";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { moveOrder, recheckPayment, transferOrder } from "@/lib/actions/orders";
import type { BranchName } from "@/lib/data/branches";
import type { OrderDetail } from "@/lib/data/orders";
import type { OrderStatus } from "@/lib/generated/prisma/enums";
import { mapLink } from "@/lib/hooks/use-locate";
import { useSubmit } from "@/lib/hooks/use-submit";
import { formatAgorot } from "@/lib/money";
import { allowedMoves, flowOf } from "@/lib/orders/status";
import { displayPhone, whatsappNumber } from "@/lib/phone";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber, formatPercent, localizeDigits, formatOrderNo } from "@/lib/utils";
import { waLink } from "@/lib/whatsapp";
import { FormAlert } from "@/components/ui/field";
import {
  BackIcon,
  StoreIcon,
  ClockIcon,
  PhoneIcon,
  PinIcon,
  PrinterIcon,
  RefreshIcon,
  WarningIcon,
  WhatsappIcon,
} from "@/components/ui/icons";
import { useCan } from "@/components/admin/current-user";
import { shopClock, shopDayLabel, TotalRow } from "@/components/site/checkout/parts";
import { PaymentChip, StatusChip } from "./order-parts";

/** An amount from Lahza, in agorot of the given currency. */
function lahzaAmount(amount: number, currency: string, locale: string) {
  if (currency.toUpperCase() === "ILS") return formatAgorot(amount, locale);
  return `${localizeDigits((amount / 100).toFixed(2), locale)} ${currency.toUpperCase()}`;
}

/** The payment-mismatch note: what Lahza took against what the order asked. */
function mismatchText(
  note: string,
  locale: string,
  t: (key: string, values: Record<string, string>) => string,
) {
  try {
    const found = JSON.parse(note) as { paid: number; paidCurrency: string; asked: number; currency: string };
    if (typeof found.paid !== "number" || typeof found.asked !== "number") return note;
    return t("mismatchNote", {
      paid: lahzaAmount(found.paid, found.paidCurrency, locale),
      asked: lahzaAmount(found.asked, found.currency, locale),
    });
  } catch {
    return note; // Written before notes were kept as data.
  }
}

/** "Hebron → Halhul", from a branch-change note, in the page's language. */
function branchMoveText(
  note: string,
  lang: "en" | "ar",
  t: (key: string, values: Record<string, string>) => string,
) {
  try {
    const found = JSON.parse(note) as {
      from: { en: string; ar: string } | null;
      to: { en: string; ar: string };
      reason?: string;
    };
    const line = t("branchMoved", {
      from: found.from?.[lang] ?? "—",
      to: found.to[lang],
    });
    return found.reason ? `${line} · ${found.reason}` : line;
  } catch {
    return note;
  }
}

/** "visa •••• 1111" as the card company wrote it, in the page's language. */
function cardText(text: string, locale: string) {
  if (locale !== "ar") return text;
  return localizeDigits(
    text.replace(/\bvisa\b/gi, "فيزا").replace(/\bmaster ?card\b/gi, "ماستركارد"),
    locale,
  );
}

function Card({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("grid content-start gap-3 rounded-3xl border-4 border-ox bg-cream2 p-[clamp(16px,2vw,22px)] sh-6", className)}>
      <h2 className="display text-[24px] leading-none text-ox">{title}</h2>
      {children}
    </section>
  );
}

export function OrderDetailView({
  order,
  branches,
}: {
  order: OrderDetail;
  /** The person's branches it could be handed to, its own included. */
  branches: BranchName[];
}) {
  const t = useTranslations("admin.orders");
  const locale = useLocale();
  const now = useNow();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const can = useCan();
  const pushToast = useUi((s) => s.pushToast);
  const move = useSubmit();
  const recheck = useSubmit();
  const transfer = useSubmit();
  const [target, setTarget] = useState<number | "">("");
  const open = order.status !== "completed" && order.status !== "cancelled";
  const targets = branches.filter((b) => b.active && b.id !== order.branch?.id);
  const canTransfer = can("orders", "edit") && open && targets.length > 0;
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  // Others work on the same orders: keep this one current.
  useEffect(() => {
    const timer = window.setInterval(() => !document.hidden && router.refresh(), 20_000);
    return () => window.clearInterval(timer);
  }, [router]);

  const when = (iso: string) =>
    `${shopDayLabel(Date.parse(iso), now, locale, { today: t("today"), tomorrow: t("tomorrow") })} · ${shopClock(Date.parse(iso), locale)}`;
  const statusName = (status: OrderStatus) =>
    t(`status.${status === "completed" ? (order.type === "delivery" ? "delivered" : "pickedUp") : status}`);

  const moves = can("orders", "edit") ? allowedMoves(order.type, order.status) : [];
  const flow = flowOf(order.type);
  const next = moves.find((s) => flow.indexOf(s) === flow.indexOf(order.status) + 1);
  const others = moves.filter((s) => s !== next && s !== "cancelled");

  const go = (to: OrderStatus, note?: string) =>
    move.submit(
      async () => {
        const result = await moveOrder({ id: order.id, from: order.status, to: to as never, reason: note });
        // Someone else moved it first: show where it is now.
        if (result.error === "stale" || result.error === "badMove") router.refresh();
        return result;
      },
      () => {
        setCancelling(false);
        setReason("");
        pushToast(t("moved", { status: statusName(to) }));
        router.refresh();
      },
    );

  const flags = order.events.filter((e) => ["paymentMismatch", "duplicatePayment", "paidAfterCancel"].includes(e.kind));
  const paidCardThenCancelled = order.status === "cancelled" && order.paymentMethod === "card" && order.paymentStatus === "paid";

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div className="grid gap-2">
          <Link href="/dashboard/orders" className="flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.12em] text-mut hover:text-ox">
            <BackIcon className="size-4 rtl:-scale-x-100" /> {t("back")}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="display text-[clamp(34px,4.2vw,54px)] leading-[0.94] text-ox">
              {t("orderNo", { n: formatOrderNo(order.id, locale) })}
            </h1>
            <StatusChip status={order.status} type={order.type} className="text-[12px]" />
            {order.branch && (
              <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ox bg-ox px-2.5 pt-[5px] pb-[3px] text-[11px] font-extrabold tracking-[0.08em] text-cream">
                <StoreIcon className="size-3.5" />
                {order.branch.name[lang]}
              </span>
            )}
          </div>
          <p className="text-[13.5px] font-semibold text-body">{t("placedAt", { when: when(order.createdAt) })}</p>
        </div>
        <button type="button" onClick={() => window.print()} className="btn btn-sm border-[3px] border-ox bg-white text-ox">
          <PrinterIcon /> {t("print")}
        </button>
      </div>

      {(flags.length > 0 || paidCardThenCancelled) && (
        <div role="alert" className="grid gap-2 rounded-3xl border-4 border-red bg-white p-4 print:hidden">
          {flags.map((flag) => (
            <p key={flag.id} className="flex items-start gap-2 text-[14px] font-extrabold text-ox">
              <WarningIcon className="mt-0.5 size-5 flex-none text-red" />
              <span>
                {t(`flags.${flag.kind}`)}
                {flag.note && flag.kind === "paymentMismatch" && (
                  <span className="mt-0.5 block text-[12.5px] font-bold text-body">{mismatchText(flag.note, locale, t)}</span>
                )}
                {flag.note && flag.kind !== "paymentMismatch" && (
                  <span className="ms-2 font-mono text-[12px] font-semibold text-mut" dir="ltr">{flag.note}</span>
                )}
              </span>
            </p>
          ))}
          {paidCardThenCancelled && (
            <p className="flex items-start gap-2 text-[14px] font-extrabold text-ox">
              <WarningIcon className="mt-0.5 size-5 flex-none text-red" />
              {t("flags.refund")}
            </p>
          )}
        </div>
      )}

      {/* ── What to do next ─────────────────────────────────────────── */}
      {moves.length > 0 && (
        <div className="grid gap-3 rounded-3xl border-4 border-ox bg-yolk p-4 sh-6 print:hidden">
          <div className="flex flex-wrap items-center gap-2.5">
            {order.status === "awaitingPayment" && (
              <p className="flex min-w-0 flex-[1_1_320px] items-start gap-2 text-[13.5px] font-bold text-ox">
                <ClockIcon className="mt-0.5 size-5 flex-none" />
                {t("awaitingHint")}
              </p>
            )}
            {next && (
              <button type="button" disabled={move.busy} onClick={() => go(next)} className="btn btn-md bg-red text-white sh-5 btn-lift disabled:opacity-70">
                {t(`next.${next === "completed" ? (order.type === "delivery" ? "delivered" : "pickedUp") : next}`)}
              </button>
            )}
            {others.map((status) => (
              <button key={status} type="button" disabled={move.busy} onClick={() => go(status)} className="btn btn-sm border-[3px] border-ox bg-white text-ox disabled:opacity-70">
                {t("moveTo", { status: statusName(status) })}
              </button>
            ))}
            <span className="flex-1" />
            {moves.includes("cancelled") && !cancelling && (
              <button type="button" onClick={() => setCancelling(true)} className="btn btn-sm border-[3px] border-red bg-white text-red">
                {t("cancel")}
              </button>
            )}
          </div>
          {cancelling && (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                go("cancelled", reason.trim());
              }}
              className="grid gap-2.5 rounded-2xl border-[3px] border-red bg-white p-3.5"
            >
              <label htmlFor="cancel-reason" className="field-label">{t("cancelWhy")}</label>
              <textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2} className="field field-area" placeholder={t("cancelPh")} />
              {order.paymentStatus === "paid" && order.paymentMethod === "card" && (
                <p className="text-[12.5px] font-bold text-red">{t("cancelPaid")}</p>
              )}
              <div className="flex flex-wrap gap-2.5">
                <button type="submit" disabled={move.busy} className="btn btn-sm bg-red text-white disabled:opacity-70">{t("cancelConfirm")}</button>
                <button type="button" onClick={() => setCancelling(false)} className="btn btn-sm border-[3px] border-ox bg-white text-ox">{t("keep")}</button>
              </div>
            </form>
          )}
          <FormAlert message={move.error} />
        </div>
      )}

      <div className="grid items-start gap-[clamp(14px,1.8vw,20px)] xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="grid gap-[clamp(14px,1.8vw,20px)]">
          <Card title={t("itemsT")}>
            <ul className="grid gap-2.5">
              {order.lines.map((line, i) => (
                <li key={i} className="flex items-start justify-between gap-3 border-b-2 border-dashed border-ox/15 pb-2.5 last:border-0">
                  <span className="min-w-0">
                    <span className="text-[15px] font-extrabold text-ox">
                      <span className="me-2 inline-grid min-w-7 place-items-center rounded-lg bg-ox px-1.5 pt-0.5 text-cream">{formatNumber(line.qty, locale)}</span>
                      {line.name[lang]}
                    </span>
                    {line.options[lang] && <span className="mt-1 block text-[13px] font-bold text-body">{line.options[lang]}</span>}
                  </span>
                  <span className="flex flex-none flex-col items-end text-[14px] font-extrabold text-ox">
                    {formatAgorot(line.total, locale)}
                    {line.percent > 0 && <span className="text-[11.5px] text-grass">−{formatPercent(line.percent, locale)}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="grid gap-1.5">
              <TotalRow label={t("subtotal")} value={formatAgorot(order.money.subtotal, locale)} />
              {order.money.productDiscount > 0 && <TotalRow tone="save" label={t("productSavings")} value={`−${formatAgorot(order.money.productDiscount, locale)}`} />}
              {order.money.orderDiscount > 0 && (
                <TotalRow tone="save" label={order.money.orderDiscountSource === "customer" ? t("customerDiscount") : t("offerDiscount")} value={`−${formatAgorot(order.money.orderDiscount, locale)}`} />
              )}
              {order.type === "delivery" && (
                <TotalRow
                  label={t("deliveryFee")}
                  value={order.money.deliveryFee === 0 ? t("free") : formatAgorot(order.money.deliveryFee, locale)}
                  was={order.money.deliveryWaived ? formatAgorot(order.money.deliveryWaived, locale) : undefined}
                />
              )}
              <div className="flex items-baseline justify-between border-t-4 border-ox pt-2.5">
                <span className="display text-[22px] text-ox">{t("total")}</span>
                <span className="display text-[30px] leading-none text-red">{formatAgorot(order.money.total, locale)}</span>
              </div>
            </div>
          </Card>

          <Card title={t("timelineT")} className="print:hidden">
            <ol className="grid gap-2.5">
              {order.events.map((event) => (
                <li key={event.id} className="grid grid-cols-[86px_minmax(0,1fr)] gap-3 text-[13px]">
                  <span className="font-bold text-mut">{shopClock(Date.parse(event.at), locale)}</span>
                  <span className="min-w-0 font-semibold text-ox">
                    {event.kind === "statusChanged" && event.to
                      ? t("events.statusChanged", { status: statusName(event.to) })
                      : t(`events.${event.kind}`)}
                    {event.by && <span className="text-mut"> — {event.by[lang]}</span>}
                    {event.note && event.kind !== "paymentStarted" && (
                      <span className="block text-[12px] break-words text-body">
                        {event.kind === "paymentSucceeded" || event.kind === "paidAfterCancel"
                          ? cardText(event.note, locale)
                          : event.kind === "paymentMismatch"
                            ? mismatchText(event.note, locale, t)
                            : event.kind === "branchChanged"
                              ? branchMoveText(event.note, lang, t)
                              : event.note}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="grid gap-[clamp(14px,1.8vw,20px)]">
          {(order.branch || canTransfer) && (
            <Card title={t("branchT")}>
              <span className="flex items-center gap-2 text-[17px] font-extrabold text-ox">
                <StoreIcon className="size-5 text-red" />
                {order.branch ? order.branch.name[lang] : t("noBranch")}
              </span>
              {canTransfer && (
                <form
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (target === "") return;
                    const to = branches.find((b) => b.id === target);
                    transfer.submit(
                      async () => {
                        const result = await transferOrder({ id: order.id, from: order.branch?.id ?? null, to: target });
                        if (result.error === "stale") router.refresh();
                        return result;
                      },
                      () => {
                        setTarget("");
                        pushToast(t("transferred", { branch: to?.name[lang] ?? "" }));
                        router.refresh();
                      },
                    );
                  }}
                  className="grid gap-2 print:hidden"
                >
                  <label htmlFor="transfer-to" className="field-label">{t("transferT")}</label>
                  <div className="flex flex-wrap gap-2">
                    <select
                      id="transfer-to"
                      value={target}
                      onChange={(e) => setTarget(e.target.value ? Number(e.target.value) : "")}
                      className="field field-select min-w-0 flex-[1_1_180px]"
                    >
                      <option value="">{t("transferPick")}</option>
                      {targets.map((b) => (
                        <option key={b.id} value={b.id}>{b.name[lang]}</option>
                      ))}
                    </select>
                    <button type="submit" disabled={target === "" || transfer.busy} className="btn btn-sm bg-ox text-cream disabled:opacity-60">
                      {transfer.busy ? t("transferring") : t("transferBtn")}
                    </button>
                  </div>
                  <p className="text-[12px] font-semibold text-body">{t("transferSub")}</p>
                  <FormAlert message={transfer.error} />
                </form>
              )}
            </Card>
          )}

          <Card title={t("customerT")}>
            <div className="grid gap-1">
              <span className="text-[17px] font-extrabold text-ox">{order.name}</span>
              <span dir="ltr" className="justify-self-start text-[14px] font-bold text-body">{displayPhone(order.phone, locale)}</span>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              <a href={`tel:${order.phone}`} className="btn btn-sm border-[3px] border-ox bg-white text-ox"><PhoneIcon className="size-4" />{t("call")}</a>
              <a href={waLink(whatsappNumber(order.phone))} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-wa text-wa-ink"><WhatsappIcon className="size-4" />{t("whatsapp")}</a>
              {order.customerId && can("customers", "read") && (
                <Link href={`/dashboard/customers/${order.customerId}`} className="btn btn-sm bg-ox text-cream">{t("profile")}</Link>
              )}
            </div>
            {order.history && (
              <p className="text-[12.5px] font-bold text-body">
                {t("history", { orders: formatNumber(order.history.orders, locale), spent: formatAgorot(order.history.spent, locale) })}
                {order.history.discountPercent > 0 && <> · {t("hasDiscount", { n: formatNumber(order.history.discountPercent, locale) })}</>}
              </p>
            )}
          </Card>

          <Card title={order.type === "delivery" ? t("deliveryT") : t("pickupT")}>
            {order.type === "delivery" && (
              <div className="grid gap-1">
                {order.area && <span className="text-[15px] font-extrabold text-ox">{order.area[lang]}</span>}
                <span className="text-[14px] font-semibold break-words whitespace-pre-line text-ox">{order.address}</span>
                {order.location && (
                  <a href={mapLink(order.location)} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1.5 justify-self-start text-[13px] font-extrabold text-ox underline decoration-red decoration-2 underline-offset-4 print:no-underline">
                    <PinIcon className="size-4 text-red" />
                    {t("map")}
                    {order.location.accuracy !== null && <span className="text-mut">(±{formatNumber(order.location.accuracy, locale)} {t("metres")})</span>}
                  </a>
                )}
              </div>
            )}
            <p className={cn("text-[14px] font-extrabold", order.scheduledFor ? "text-red" : "text-ox")}>
              {order.scheduledFor ? t("scheduled", { when: when(order.scheduledFor) }) : t("asapLong")}
            </p>
            {order.notes && (
              <div className="rounded-2xl border-[3px] border-dashed border-red bg-white p-3">
                <span className="field-label">{t("notes")}</span>
                <p className="mt-1 text-[14px] font-bold break-words whitespace-pre-line text-ox">{order.notes}</p>
              </div>
            )}
            {order.cancelReason && (
              <p className="text-[13px] font-bold text-red">{t("cancelledBecause", { reason: order.cancelReason })}</p>
            )}
          </Card>

          <Card title={t("paymentT")}>
            <PaymentChip method={order.paymentMethod} status={order.paymentStatus} />
            {order.payments.length > 0 && (
              <ul className="grid gap-2">
                {order.payments.map((p) => (
                  <li key={p.id} className="grid gap-0.5 rounded-2xl bg-white p-3 text-[12.5px]">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-ox">{t(`attempt.${p.status}`)}</span>
                      <span className="font-bold text-ox">{formatAgorot(p.amount, locale)}</span>
                    </span>
                    <span dir="ltr" className="justify-self-start font-mono text-[11.5px] text-mut">{p.reference}</span>
                    {(p.cardBrand || p.cardLast4) && <span className="font-semibold text-body">{cardText([p.cardBrand, p.cardLast4 && `•••• ${p.cardLast4}`].filter(Boolean).join(" "), locale)}</span>}
                    {/* The bank's own words, worth reading only when it said no. */}
                    {p.gatewayResponse && p.status === "failed" && (
                      <span className="font-semibold text-body">
                        {t("bankSaid")} <bdi className="font-mono text-[11.5px]">{p.gatewayResponse}</bdi>
                      </span>
                    )}
                    <span className="font-semibold text-mut">{when(p.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            {order.paymentMethod === "card" && order.paymentStatus !== "paid" && order.payments.length > 0 && (
              <button
                type="button"
                disabled={recheck.busy}
                onClick={() => recheck.submit(() => recheckPayment(order.id), () => router.refresh())}
                className="btn btn-sm justify-self-start border-[3px] border-ox bg-white text-ox print:hidden"
              >
                <RefreshIcon className={cn(recheck.busy && "animate-spin")} />
                {t("recheck")}
              </button>
            )}
            <FormAlert message={recheck.error} />
          </Card>
        </div>
      </div>
    </div>
  );
}
