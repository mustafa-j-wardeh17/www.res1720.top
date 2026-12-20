"use client";

import { useLocale } from "next-intl";
import { cn, formatNumber } from "@/lib/utils";
import { CheckIcon } from "@/components/ui/icons";
import { SHOP_TIME_ZONE, shopDay } from "@/lib/orders/schedule";

/** One numbered step of the checkout. */
export function Step({
  n,
  title,
  aside,
  children,
  id,
}: {
  n: number;
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  const locale = useLocale();
  return (
    <section
      id={id}
      aria-labelledby={`${id ?? `step-${n}`}-title`}
      className="scroll-mt-28 rounded-[28px] border-[5px] border-ox bg-cream2 p-[clamp(16px,2.4vw,26px)] sh-8"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2
          id={`${id ?? `step-${n}`}-title`}
          className="flex items-center gap-3 text-ox"
        >
          <span
            aria-hidden
            className="grid size-9 flex-none place-items-center rounded-full bg-red pt-1 text-[17px] font-extrabold text-white"
          >
            {formatNumber(n, locale)}
          </span>
          <span className="display text-[clamp(22px,2.4vw,28px)] leading-none">
            {title}
          </span>
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/**
 * A big radio card. Native radio underneath, so arrow keys and screen readers
 * behave as they should.
 */
export function Choice({
  name,
  value,
  checked,
  onChange,
  disabled,
  icon,
  title,
  detail,
  badge,
  className,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
  title: React.ReactNode;
  detail?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative flex min-w-0 cursor-pointer items-start gap-3 rounded-[20px] border-4 p-3.5 transition-[background-color,border-color,transform] duration-200 has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-red",
        checked
          ? "border-ox bg-yolk"
          : "border-ox/25 bg-white hover:border-ox/60",
        disabled && "cursor-not-allowed opacity-50 hover:border-ox/25",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
      />
      {icon && (
        <span
          aria-hidden
          className={cn(
            "grid size-11 flex-none place-items-center rounded-2xl border-[3px] border-ox",
            checked ? "bg-ox text-yolk" : "bg-cream text-ox",
          )}
        >
          {icon}
        </span>
      )}
      <span className="grid min-w-0 flex-1 gap-0.5 pt-0.5">
        <span className="flex flex-wrap items-center gap-2 text-[15.5px] leading-tight font-extrabold text-ox">
          {title}
          {badge}
        </span>
        {detail && (
          <span className="text-[13px] leading-snug font-semibold text-body">
            {detail}
          </span>
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          "grid size-6 flex-none place-items-center rounded-full border-[3px] border-ox",
          checked ? "bg-red text-white" : "bg-white text-transparent",
        )}
      >
        <CheckIcon className="size-3" />
      </span>
    </label>
  );
}

/** A line of the totals. */
export function TotalRow({
  label,
  value,
  tone,
  was,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  tone?: "save";
  /** Struck-through value before it. */
  was?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3 text-[14.5px] font-bold",
        tone === "save" ? "text-grass" : "text-ox",
      )}
    >
      <span className="min-w-0">{label}</span>
      <span className="flex flex-none items-baseline gap-2">
        {was && (
          <s className="text-[12.5px] text-mut decoration-red decoration-2">
            {was}
          </s>
        )}
        {value}
      </span>
    </div>
  );
}

/** `7:30 PM` / `٧:٣٠ م`, in the shop's own time. */
export function shopClock(at: number, locale: string): string {
  return new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG-u-nu-arab" : "en-US",
    { hour: "numeric", minute: "2-digit", timeZone: SHOP_TIME_ZONE },
  ).format(at);
}

/** "Today", "Tomorrow", or the weekday, in the shop's own time. */
export function shopDayLabel(
  at: number,
  now: number,
  locale: string,
  words: { today: string; tomorrow: string },
): string {
  const day = shopDay(at);
  if (day === shopDay(now)) return words.today;
  if (day === shopDay(now + 24 * 3600_000)) return words.tomorrow;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    weekday: "long",
    timeZone: SHOP_TIME_ZONE,
  }).format(at);
}

/** `31 Dec` / `٣١ ديسمبر`, for "until …". */
export function shortDate(day: string, locale: string): string {
  return new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG-u-nu-arab" : "en-GB",
    { day: "numeric", month: "short", timeZone: "UTC" },
  ).format(new Date(`${day}T12:00:00Z`));
}
