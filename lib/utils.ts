import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Conditional className helper used across every component.
 *
 * twMerge is what makes the `className` prop on our components behave like a
 * real override: a caller passing `border-[3px]` beats the component's own
 * `border-4` regardless of stylesheet order.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** `52 ₪` — prices are whole shekels everywhere in the shop. */
export function money(n: number, locale: string): string {
  return `${formatNumber(n, locale)} ₪`;
}

/** Locale-aware digits: Western in English, Eastern Arabic in Arabic. */
export function formatNumber(n: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US").format(n);
}

/** An order number, 1042 → "1042" or "١٠٤٢": a name, so never grouped like an amount. */
export function formatOrderNo(id: number, locale: string): string {
  return localizeDigits(String(id), locale);
}

/** 15 → "15%", or "١٥٪" in Arabic. */
export function formatPercent(n: number, locale: string): string {
  return `${formatNumber(n, locale)}${locale === "ar" ? "٪" : "%"}`;
}

/**
 * Rewrite the Western digits inside an already-formatted string — a phone
 * number, an address, a time — into Eastern Arabic ones for the `ar` locale.
 *
 * `formatNumber` cannot do this job: it takes a number, so it would strip the
 * `+`, the spaces and the leading zero that make a dialable number readable.
 * Every other numeral on the Arabic site is Eastern Arabic, so a Western-digit
 * phone in the footer is the one place the page slips back into the other
 * language mid-sentence.
 */
export function localizeDigits(value: string, locale: string): string {
  if (locale !== "ar") return value;
  const eastern = "٠١٢٣٤٥٦٧٨٩";
  return value.replace(/[0-9]/g, (d) => eastern[Number(d)]);
}

/** The other way round, for digits typed on an Arabic keyboard. */
export function toLatinDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
}

/** Date and time of something that happened, on the shop's clock. */
export function formatMoment(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(
    locale === "ar" ? "ar-EG-u-nu-arab" : "en-GB",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Hebron",
    },
  ).format(new Date(iso));
}

export function formatDate(iso: string, locale: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(
      locale === "ar" ? "ar-EG-u-nu-arab" : "en-GB",
      { day: "numeric", month: "short", year: "numeric" },
    );
  } catch {
    return iso;
  }
}

/**
 * `JULY 2026` / `تموز ٢٠٢٦` from an ISO date. The `ar-PS` locale is what gives
 * the Levantine month names people here actually use, not `يوليو`.
 */
export function formatMonth(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(
    locale === "ar" ? "ar-PS-u-nu-arab" : "en-US",
    { month: "long", year: "numeric", timeZone: "UTC" },
  )
    .format(new Date(iso))
    .toUpperCase();
}

const WEEK = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

/** `SAT` (or `Saturday`) / `السبت`. */
export function weekDayName(
  day: (typeof WEEK)[number],
  locale: string,
  style: "short" | "long" = "short",
): string {
  // 1 January 2023 was a Sunday; the date only exists to be named.
  const date = new Date(Date.UTC(2023, 0, 1 + WEEK.indexOf(day)));
  const name = new Intl.DateTimeFormat(locale === "ar" ? "ar-PS" : "en-US", {
    weekday: style,
    timeZone: "UTC",
  }).format(date);
  return style === "short" ? name.toUpperCase() : name;
}

/** URL-safe identifier: lowercase letters, digits and single dashes. */
export function slugify(input: string): string {
  return String(input ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** First two characters, used as a fallback tile when a product has no photo. */
export function initials(name: string): string {
  return name.slice(0, 2).toUpperCase();
}

/**
 * `YA` for "Yousef A.", `ي` for "يوسف". One letter in Arabic, where two letters
 * side by side would join into something that looks like a word.
 */
export function personInitials(name: string, locale: string): string {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, locale === "ar" ? 1 : 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

/** Open a URL in a new tab without leaking the opener reference. */
export function openExternal(url: string): void {
  window.open(url, "_blank", "noopener,noreferrer");
}
