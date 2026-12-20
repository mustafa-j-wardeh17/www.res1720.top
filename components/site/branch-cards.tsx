"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useNow } from "@/components/clock";
import { byDistance, nearest, type LatLng } from "@/lib/branches/geo";
import { useLocate } from "@/lib/hooks/use-locate";
import { hoursLine } from "@/lib/hours";
import { isOpenAt } from "@/lib/orders/schedule";
import { cn, localizeDigits } from "@/lib/utils";
import { telLink, waLink } from "@/lib/whatsapp";
import type { Bilingual, OpeningHours } from "@/lib/types";
import {
  ArrowIcon,
  ClockIcon,
  LocateIcon,
  PhoneIcon,
  PinIcon,
  ScooterIcon,
  StoreIcon,
  WhatsappIcon,
} from "@/components/ui/icons";
import { Reveal } from "@/components/site/primitives";
import { useDistance } from "@/components/site/checkout/branch-step";

export interface BranchCard {
  id: number;
  name: Bilingual;
  address: Bilingual;
  /** The branch's own, else the shop's. */
  phone: string;
  whatsapp: string;
  location: LatLng | null;
  delivery: boolean;
  pickup: boolean;
  hours: OpeningHours;
}

/** Three looks, in turn, so a row of branches does not read as one block. */
const TONES = [
  {
    card: "bg-red text-white",
    title: "text-yolk",
    hours: "bg-ox text-yolk",
    chip: "border-white/70 text-white",
    number: "border-yolk text-yolk",
  },
  {
    card: "bg-ox text-cream",
    title: "text-yolk",
    hours: "bg-red text-white",
    chip: "border-cream/60 text-cream",
    number: "border-yolk text-yolk",
  },
  {
    card: "bg-yolk text-ox",
    title: "text-red",
    hours: "bg-ox text-yolk",
    chip: "border-ox/60 text-ox",
    number: "border-red text-red",
  },
] as const;

const directions = (branch: BranchCard, lang: "en" | "ar") =>
  branch.location
    ? `https://www.google.com/maps/dir/?api=1&destination=${branch.location.lat},${branch.location.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.address[lang] || branch.name[lang])}`;

/**
 * The shop's open branches as cards: where, when, what they do, and a tap to
 * call, message or get directions. "Find my nearest branch" puts the closest
 * one first and says how far each is.
 */
export function BranchCards({ branches }: { branches: BranchCard[] }) {
  const t = useTranslations("branches");
  const tc = useTranslations("checkout");
  const tf = useTranslations("footer");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const now = useNow();
  const distance = useDistance();
  const { locate, busy, error } = useLocate();
  const [here, setHere] = useState<LatLng | null>(null);

  const sorted = byDistance(branches, here);
  const closest = nearest(branches, here);
  const findable = branches.filter((b) => b.location).length > 1;
  const single = branches.length === 1;

  return (
    <div className="grid gap-[clamp(18px,2.4vw,28px)]">
      {findable && (
        <div className="flex flex-wrap items-center justify-center gap-3 text-center">
          <button
            type="button"
            disabled={busy}
            onClick={() => locate(setHere)}
            className="btn btn-md bg-ox text-cream sh-4 btn-lift disabled:opacity-70"
          >
            {busy ? (
              <span aria-hidden className="size-4 animate-spin rounded-full border-[3px] border-cream border-t-transparent" />
            ) : (
              <LocateIcon className="size-[18px]" />
            )}
            {busy ? tc("locating") : t("findNearest")}
          </button>
          <p aria-live="polite" className="text-[13.5px] font-semibold text-body empty:hidden">
            {error ? t(`locateErr.${error}`) : closest ? t("nearestIs", { name: closest.name[lang] }) : ""}
          </p>
        </div>
      )}

      <div
        className={cn(
          "grid gap-[clamp(18px,2.4vw,30px)]",
          single
            ? "mx-auto w-full max-w-[640px]"
            : "[grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))]",
        )}
      >
        {sorted.map((branch, i) => {
          const tone = TONES[branches.findIndex((b) => b.id === branch.id) % TONES.length];
          const open = isOpenAt(branch.hours, now);
          const isNearest = closest?.id === branch.id;
          return (
            <Reveal
              as="article"
              key={branch.id}
              aria-label={branch.name[lang]}
              className={cn(
                "relative flex flex-col gap-4 rounded-[28px] border-[5px] border-ox px-[clamp(18px,2.2vw,28px)] pt-7 pb-6 sh-8",
                tone.card,
                isNearest && "outline-[5px] outline-offset-4 outline-grass",
              )}
            >
              {isNearest && (
                <span className="absolute -top-4 start-6 rounded-full border-[3px] border-ox bg-grass px-3.5 pt-[7px] pb-1 text-[11.5px] font-extrabold tracking-[0.12em] text-ox">
                  {t("nearestYou")}
                </span>
              )}

              <div className="flex items-center justify-between gap-3">
                <span
                  aria-hidden
                  className={cn(
                    "display grid h-9 min-w-9 place-items-center rounded-full border-[3px] px-2 pt-1 text-[17px] leading-none",
                    tone.number,
                  )}
                >
                  {localizeDigits(String(i + 1).padStart(2, "0"), locale)}
                </span>
                <span
                  className={cn(
                    "flex items-center gap-2 rounded-full border-[3px] border-ox px-3 pt-[7px] pb-1 text-[11px] font-extrabold tracking-[0.14em]",
                    open ? "bg-mint text-ox" : "bg-cream text-ox",
                  )}
                >
                  <span aria-hidden className="relative flex size-2.5">
                    {open && <span className="absolute inset-0 animate-ping rounded-full bg-grass opacity-70" />}
                    <span className={cn("relative size-2.5 rounded-full", open ? "bg-grass" : "bg-red")} />
                  </span>
                  {t(open ? "openNow" : "closedNow")}
                </span>
              </div>

              <h3 className={cn("display ink-2 text-[clamp(30px,3.2vw,44px)] leading-[0.95]", tone.title)}>
                {branch.name[lang]}
              </h3>

              {branch.address[lang] && (
                <p className="flex items-start gap-2 text-[15px] leading-normal font-semibold">
                  <PinIcon className="mt-0.5 size-[18px] flex-none" aria-hidden />
                  <span className="min-w-0 break-words whitespace-pre-line">{branch.address[lang]}</span>
                </p>
              )}

              <p className={cn("flex items-center gap-2 justify-self-start self-start rounded-full px-4 pt-[9px] pb-1.5 text-[12px] font-extrabold tracking-[0.1em]", tone.hours)}>
                <ClockIcon className="size-4 flex-none" aria-hidden />
                {hoursLine(branch.hours, locale, tf("midnight"))}
              </p>

              <ul className="flex flex-wrap gap-2" aria-label={t("services")}>
                {branch.delivery && (
                  <li className={cn("flex items-center gap-1.5 rounded-full border-2 px-3 pt-[6px] pb-1 text-[11.5px] font-extrabold tracking-[0.08em]", tone.chip)}>
                    <ScooterIcon className="size-4" aria-hidden />
                    {t("delivery")}
                  </li>
                )}
                {branch.pickup && (
                  <li className={cn("flex items-center gap-1.5 rounded-full border-2 px-3 pt-[6px] pb-1 text-[11.5px] font-extrabold tracking-[0.08em]", tone.chip)}>
                    <StoreIcon className="size-4" aria-hidden />
                    {t("pickup")}
                  </li>
                )}
                {branch.distance !== null && (
                  <li className={cn("flex items-center gap-1.5 rounded-full border-2 px-3 pt-[6px] pb-1 text-[11.5px] font-extrabold tracking-[0.08em]", tone.chip)}>
                    <LocateIcon className="size-4" aria-hidden />
                    {t("away", { distance: distance(branch.distance) })}
                  </li>
                )}
              </ul>

              <div className="mt-auto flex flex-wrap gap-2 pt-1">
                <a href={telLink(branch.phone)} className="btn btn-sm border-[3px] border-ox bg-cream text-ox hover:bg-white">
                  <PhoneIcon className="size-4" aria-hidden />
                  {t("call")}
                </a>
                <a href={waLink(branch.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn btn-sm border-[3px] border-ox bg-wa text-wa-ink">
                  <WhatsappIcon className="size-4" aria-hidden />
                  {t("whatsapp")}
                </a>
                <a href={directions(branch, lang)} target="_blank" rel="noopener noreferrer" className="btn btn-sm border-[3px] border-ox bg-white text-ox">
                  {t("directions")}
                  <ArrowIcon className="size-4 rtl:-scale-x-100" aria-hidden />
                </a>
              </div>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}
