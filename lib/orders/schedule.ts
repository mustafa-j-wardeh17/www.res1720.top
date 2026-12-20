import type { WeekDay } from "@/lib/generated/prisma/enums";
import { splitWeek } from "@/lib/hours";
import type { OpeningHours } from "@/lib/types";

/**
 * When an order can be for: now, while the shop is open, or a time slot later
 * today or tomorrow. The shop's hours are wall-clock times in Hebron, so every
 * calculation goes through that time zone, summer time included. Shared by the
 * checkout page and the server, which checks the customer's choice again.
 */

export const SHOP_TIME_ZONE = "Asia/Hebron";
const MINUTE = 60_000;

/** Slots are this far apart, on the hour and the half hour. */
export const SLOT_STEP = 30 * MINUTE;
/** The kitchen's first half hour is for getting going. */
const WARM_UP = 30 * MINUTE;
/** No new orders this close to closing time. */
export const LAST_CALL = 15 * MINUTE;
/** How far ahead the first slot is. */
export const LEAD = { delivery: 45 * MINUTE, pickup: 25 * MINUTE } as const;

const WEEK_DAYS: WeekDay[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: SHOP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The date in Hebron: `2026-12-15`. */
export const shopDay = (at: Date | number) => dayFormat.format(at);

/** `2026-12-15` + 1 → `2026-12-16`. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const offsetFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: SHOP_TIME_ZONE,
  timeZoneName: "longOffset",
});

/** Minutes Hebron is ahead of UTC at that moment: 120 or 180. */
function offsetAt(at: number): number {
  const name =
    offsetFormat.formatToParts(at).find((p) => p.type === "timeZoneName")
      ?.value ?? "GMT";
  const match = name.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

/** `2026-12-15` at `18:30` in Hebron, as a moment. */
export function shopTime(day: string, time: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  // Twice, so a clock change between the guess and the answer is still right.
  const first = wall - offsetAt(wall) * MINUTE;
  return wall - offsetAt(first) * MINUTE;
}

const weekDayOf = (day: string): WeekDay =>
  WEEK_DAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];

export interface Window {
  start: number;
  end: number;
}

/** Opening periods from yesterday (a night that runs past midnight) on. */
export function openWindows(
  hours: OpeningHours,
  now: number,
  days = 3,
): Window[] {
  const open = new Set(splitWeek(hours).open);
  const today = shopDay(now);
  const windows: Window[] = [];
  for (let i = -1; i <= days; i++) {
    const day = addDays(today, i);
    if (!open.has(weekDayOf(day))) continue;
    const start = shopTime(day, hours.opensAt);
    // Closing at or before opening time means after midnight.
    const end =
      hours.closesAt > hours.opensAt
        ? shopTime(day, hours.closesAt)
        : shopTime(addDays(day, 1), hours.closesAt);
    if (end > now) windows.push({ start, end });
  }
  return windows;
}

/** Whether the doors are open at that moment (no last-call margin). */
export function isOpenAt(hours: OpeningHours, now: number): boolean {
  return openWindows(hours, now, 0).some((w) => now >= w.start && now < w.end);
}

/**
 * Whether "as soon as possible" can be ordered now. With no opening hours on
 * the About page the shop is taken to be always open.
 */
export function canOrderNow(hours: OpeningHours | null, now: number): boolean {
  if (!hours) return true;
  return openWindows(hours, now, 0).some(
    (w) => now >= w.start && now < w.end - LAST_CALL,
  );
}

/** Every slot that can be chosen now, soonest first, for the next two days. */
export function orderSlots(
  hours: OpeningHours | null,
  now: number,
  type: "delivery" | "pickup",
): number[] {
  if (!hours) return [];
  const earliest = now + LEAD[type];
  const horizon = shopTime(addDays(shopDay(now), 2), "00:00");
  const slots: number[] = [];
  for (const w of openWindows(hours, now, 1)) {
    const from = Math.max(w.start + WARM_UP, earliest);
    let slot = Math.ceil(from / SLOT_STEP) * SLOT_STEP;
    for (; slot <= w.end - LAST_CALL && slot < horizon; slot += SLOT_STEP) {
      slots.push(slot);
    }
  }
  return slots;
}

/**
 * The server's check of a chosen slot. The customer may have taken a while to
 * fill the form in, so a slot that has just slipped inside the lead time is
 * still fine, as long as it is in the future and inside opening hours.
 */
export function slotAllowed(
  hours: OpeningHours | null,
  slot: number,
  now: number,
): boolean {
  if (!hours || slot % SLOT_STEP !== 0) return false;
  if (slot < now + 10 * MINUTE || slot > now + 3 * 24 * 60 * MINUTE) {
    return false;
  }
  return openWindows(hours, now, 3).some(
    (w) => slot >= w.start + WARM_UP && slot <= w.end - LAST_CALL,
  );
}
