import type { WeekDay } from "@/lib/generated/prisma/enums";
import type { OpeningHours } from "@/lib/types";
import { weekDayName } from "@/lib/utils";

const WEEK: WeekDay[] = [
  "saturday",
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

/** Open and closed days, each in order, for a week that may wrap around. */
export function splitWeek({ dayStart, dayEnd }: OpeningHours) {
  const from = WEEK.indexOf(dayStart);
  const week = [...WEEK.slice(from), ...WEEK.slice(0, from)];
  const open = week.indexOf(dayEnd) + 1;
  return { open: week.slice(0, open), closed: week.slice(open) };
}

/** `SAT – THU`, or the one day when there is only one. */
export function dayRange(
  days: WeekDay[],
  locale: string,
  style?: "short" | "long",
): string {
  return [...new Set([days[0], days[days.length - 1]])]
    .map((day) => weekDayName(day, locale, style))
    .join(" – ");
}

/**
 * `10:00 AM` / `١٠ صباحاً`. `midnight` is what the language calls 00:00, for
 * which the browser's own "١٢ في المساء" would be a surprise.
 */
export function clockTime(time: string, locale: string, midnight: string) {
  if (time === "00:00") return midnight;
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date(Date.UTC(2023, 0, 1, hour, minute));
  if (locale !== "ar") {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(date);
  }
  return (
    new Intl.DateTimeFormat("ar-EG-u-nu-arab", {
      hour: "numeric",
      ...(minute > 0 && { minute: "2-digit" }),
      ...(hour > 0 && { dayPeriod: "long" }),
      hour12: true,
      timeZone: "UTC",
    })
      .format(date)
      // The site writes its tanween after the alef.
      .replace("ًا", "اً")
  );
}

/** `SAT – THU · 10:00 AM – Midnight`, a branch's hours on one line. */
export function hoursLine(hours: OpeningHours, locale: string, midnight: string) {
  const days = dayRange(splitWeek(hours).open, locale);
  const time = [hours.opensAt, hours.closesAt]
    .map((at) => clockTime(at, locale, midnight))
    .join(" – ");
  return `${days} · ${time}`;
}
