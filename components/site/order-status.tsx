"use client";

import { useLocale, useTranslations } from "next-intl";
import type { OpeningHours } from "@/lib/types";
import { clockTime } from "@/lib/hours";
import { addDays, canOrderNow, openWindows, shopDay } from "@/lib/orders/schedule";
import { cn } from "@/lib/utils";
import { ClockIcon, ScooterIcon, StoreIcon } from "@/components/ui/icons";
import { useNow } from "@/components/clock";

export interface Ordering {
  /** The owner's switch for online orders. */
  open: boolean;
  /** The shop's hours; null = always open. */
  hours: OpeningHours | null;
  pickup: boolean;
}

/** `HH:MM` in Hebron for a moment. */
const wallTime = (at: number) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Hebron",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(at);

/**
 * Can I order now, and how long will it take? Answered before anything else
 * on the home page and the menu: "Open now · until 11 PM", the delivery and
 * pickup times, or when the shop opens again and that ordering ahead works.
 * Ticks with the page's clock (components/clock.tsx), so it changes at
 * closing time without a reload.
 */
export function OrderStatus({
  ordering,
  className,
}: {
  ordering: Ordering;
  className?: string;
}) {
  const t = useTranslations("status");
  const locale = useLocale();
  const now = useNow();
  const { hours } = ordering;
  const midnight = t("midnight");

  let tone: "open" | "closed" | "paused";
  let head: string;
  if (!ordering.open) {
    tone = "paused";
    head = t("paused");
  } else if (canOrderNow(hours, now)) {
    tone = "open";
    const window = hours && openWindows(hours, now, 0).find((w) => now >= w.start && now < w.end);
    head = window
      ? `${t("openNow")} · ${t("until", { time: clockTime(wallTime(window.end), locale, midnight) })}`
      : t("openNow");
  } else {
    tone = "closed";
    const next = hours && openWindows(hours, now, 7).find((w) => w.start > now);
    if (next) {
      const day = shopDay(next.start);
      const today = shopDay(now);
      const when =
        day === today
          ? t("today")
          : day === addDays(today, 1)
            ? t("tomorrow")
            : new Intl.DateTimeFormat(locale === "ar" ? "ar-PS" : "en-US", {
                weekday: "long",
                timeZone: "Asia/Hebron",
              }).format(next.start);
      head = t("opens", { when, time: clockTime(wallTime(next.start), locale, midnight) });
    } else {
      head = t("closedNow");
    }
  }

  const chip =
    "flex items-center gap-1.5 rounded-full border-[3px] border-ox bg-cream2 px-3 pt-[7px] pb-[5px] text-[11.5px] font-extrabold tracking-[0.08em] text-ox uppercase";

  return (
    <div
      role="status"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      <span
        className={cn(
          chip,
          "shadow-[2px_3px_0_var(--color-ox)]",
          tone === "open" ? "bg-lime" : tone === "closed" ? "bg-yolk" : "bg-red text-white",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "relative size-2.5 flex-none rounded-full border-2 border-ox",
            tone === "open" ? "bg-grass" : "bg-red",
          )}
        >
          {tone === "open" && (
            <span className="absolute -inset-[3px] animate-ping rounded-full bg-grass/60 motion-reduce:hidden" />
          )}
        </span>
        {head}
      </span>
      {tone !== "paused" && (
        <>
          <span className={chip}>
            <ScooterIcon className="size-[17px]" />
            {t("delivery")}
          </span>
          {ordering.pickup && (
            <span className={chip}>
              <StoreIcon className="size-[16px]" />
              {t("pickup")}
            </span>
          )}
          {tone === "closed" && (
            <span className={chip}>
              <ClockIcon className="size-[16px]" />
              {t("ahead")}
            </span>
          )}
        </>
      )}
    </div>
  );
}
