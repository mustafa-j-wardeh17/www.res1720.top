"use client";

import { useNow } from "@/components/clock";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { OrderRow } from "@/lib/data/orders";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/generated/prisma/enums";
import { formatAgorot } from "@/lib/money";
import { STATUS_TONE } from "@/lib/orders/status";
import { displayPhone } from "@/lib/phone";
import { cn, formatNumber, formatOrderNo } from "@/lib/utils";
import { WarningIcon } from "@/components/ui/icons";
import { shopClock, shopDayLabel } from "@/components/site/checkout/parts";

export function StatusChip({
  status,
  type,
  className,
}: {
  status: OrderStatus;
  type: "delivery" | "pickup";
  className?: string;
}) {
  const t = useTranslations("admin.orders.status");
  return (
    <span
      className={cn(
        "inline-flex items-center justify-self-start rounded-full border-2 border-ox px-2.5 pt-[5px] pb-[3px] text-[10.5px] font-extrabold tracking-[0.1em] whitespace-nowrap",
        STATUS_TONE[status],
        className,
      )}
    >
      {t(status === "completed" ? (type === "delivery" ? "delivered" : "pickedUp") : status)}
    </span>
  );
}

const PAY_TONE: Record<PaymentStatus, string> = {
  unpaid: "bg-cream text-ox",
  pending: "bg-yolk text-ox",
  paid: "bg-mint text-ox",
  failed: "bg-white text-red",
};

export function PaymentChip({
  method,
  status,
}: {
  method: PaymentMethod;
  status: PaymentStatus;
}) {
  const t = useTranslations("admin.orders");
  return (
    <span className="grid justify-items-start gap-1">
      <span className="text-[12.5px] font-extrabold text-ox">{t(`method.${method}`)}</span>
      <span className={cn("status-pill", PAY_TONE[status])}>{t(`pay.${status}`)}</span>
    </span>
  );
}

/** When an order was placed: "Today · 7:42 PM". */
export function Placed({ at }: { at: string }) {
  const t = useTranslations("admin.orders");
  const locale = useLocale();
  const now = useNow();
  const time = Date.parse(at);
  return (
    <span className="grid text-[12.5px] leading-tight font-bold text-ox">
      <span>{shopClock(time, locale)}</span>
      <span className="text-[11.5px] font-semibold text-mut">
        {shopDayLabel(time, now, locale, { today: t("today"), tomorrow: t("tomorrow") })}
      </span>
    </span>
  );
}

/** The order table's rows, shared by the orders page, the front page and a customer's page. */
export function OrderRows({
  rows,
  showCustomer = true,
  showBranch = false,
}: {
  rows: OrderRow[];
  showCustomer?: boolean;
  /** For someone who sees more than one branch. */
  showBranch?: boolean;
}) {
  const t = useTranslations("admin.orders");
  const locale = useLocale();
  const now = useNow();
  const lang = locale === "ar" ? "ar" : "en";
  return (
    <>
      <div className={cn("adm-head", showCustomer ? "cols-ord" : "cols-ord-c")}>
        <span>{t("cNo")}</span>
        <span>{t("cPlaced")}</span>
        {showCustomer && <span>{t("cCustomer")}</span>}
        <span>{t("cWhere")}</span>
        <span>{t("cItems")}</span>
        <span>{t("cTotal")}</span>
        <span>{t("cPayment")}</span>
        <span>{t("cStatus")}</span>
      </div>
      {rows.map((order) => (
        <Link
          key={order.id}
          href={`/dashboard/orders/${order.id}`}
          className={cn(
            "adm-row focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-red",
            showCustomer ? "cols-ord" : "cols-ord-c",
            order.status === "new" && "bg-yolk/35",
          )}
        >
          <span className="flex items-center gap-1.5 text-[14px] font-extrabold text-ox">
            #{formatOrderNo(order.id, locale)}
            {order.flagged && <WarningIcon className="size-4 text-red" aria-label={t("flagged")} />}
          </span>
          <Placed at={order.createdAt} />
          {showCustomer && (
            <span className="grid min-w-0">
              <span className="truncate text-[13.5px] font-extrabold text-ox">{order.name}</span>
              <span dir="ltr" className="justify-self-start text-[12px] font-semibold text-mut">
                {displayPhone(order.phone, locale)}
              </span>
            </span>
          )}
          <span className="grid min-w-0">
            {showBranch && order.branch && (
              <span className="mb-0.5 justify-self-start truncate rounded-full bg-ox px-2 pt-[3px] pb-px text-[10.5px] font-extrabold tracking-[0.06em] text-cream">
                {order.branch.name[lang]}
              </span>
            )}
            <span className="truncate text-[13px] font-bold text-ox">
              {order.type === "delivery" ? (order.area?.[lang] ?? t("delivery")) : t("pickup")}
            </span>
            <span className={cn("text-[11.5px] font-extrabold", order.scheduledFor ? "text-red" : "text-mut")}>
              {order.scheduledFor
                ? `${shopDayLabel(Date.parse(order.scheduledFor), now, locale, { today: t("today"), tomorrow: t("tomorrow") })} ${shopClock(Date.parse(order.scheduledFor), locale)}`
                : t("asap")}
            </span>
          </span>
          <span className="text-[13px] font-bold text-body">{formatNumber(order.items, locale)}</span>
          <span className="text-[14px] font-extrabold text-ox">{formatAgorot(order.total, locale)}</span>
          <PaymentChip method={order.paymentMethod} status={order.paymentStatus} />
          <StatusChip status={order.status} type={order.type} />
        </Link>
      ))}
    </>
  );
}
