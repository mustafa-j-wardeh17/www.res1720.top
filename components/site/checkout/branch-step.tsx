"use client";

import { useLocale, useTranslations } from "next-intl";
import { byDistance, nearest, type LatLng } from "@/lib/branches/geo";
import { useLocate } from "@/lib/hooks/use-locate";
import { hoursLine } from "@/lib/hours";
import { isOpenAt } from "@/lib/orders/schedule";
import { cn } from "@/lib/utils";
import { LocateIcon, PinIcon, StoreIcon } from "@/components/ui/icons";
import { Choice } from "./parts";
import type { CheckoutConfig } from "./types";

type Branch = CheckoutConfig["branches"][number];

/** 640 m, 2.4 km — in the page's own digits. */
export function useDistance() {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const tag = locale === "ar" ? "ar-EG" : "en-US";
  return (metres: number) =>
    metres < 1000
      ? t("metres", {
          n: new Intl.NumberFormat(tag).format(Math.max(10, Math.round(metres / 10) * 10)),
        })
      : t("km", {
          n: new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }).format(metres / 1000),
        });
}

/**
 * The branches a customer can choose from, nearest first once they share
 * where they are. Finding them picks the nearest one for them; they can still
 * pick another.
 */
export function BranchChooser({
  branches,
  selectedId,
  onSelect,
  here,
  onHere,
  error,
  hint,
  now,
  canLocate = true,
}: {
  branches: Branch[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** Where the customer is, when they told us. */
  here: LatLng | null;
  onHere: (point: LatLng) => void;
  error?: string;
  hint?: string;
  /** The shop's clock, to say which branches are open right now. */
  now: number;
  /** Off when the distance already comes from a pinned address. */
  canLocate?: boolean;
}) {
  const t = useTranslations("checkout");
  const tf = useTranslations("footer");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const distance = useDistance();
  const { locate, busy, error: locateError } = useLocate();
  const sorted = byDistance(branches, here);
  const closest = nearest(branches, here);
  const located = branches.some((branch) => branch.location);

  return (
    <div className="grid gap-3">
      {!(located && canLocate) && hint && (
        <p className="text-[12.5px] leading-snug font-semibold text-body">{hint}</p>
      )}
      {located && canLocate && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl bg-white/70 p-3">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              locate((point) => {
                onHere(point);
                const best = nearest(branches, point);
                if (best) onSelect(best.id);
              })
            }
            className="btn btn-sm bg-ox text-cream disabled:opacity-70"
          >
            {busy ? (
              <span aria-hidden className="size-4 animate-spin rounded-full border-[3px] border-cream border-t-transparent" />
            ) : (
              <LocateIcon className="size-4" />
            )}
            {busy ? t("locating") : t("findNearest")}
          </button>
          <p className="min-w-0 flex-1 text-[12.5px] leading-snug font-semibold text-body" aria-live="polite">
            {locateError ? t(`locateErr.${locateError}`) : here ? t("sortedNearest") : (hint ?? t("findNearestHint"))}
          </p>
        </div>
      )}

      <div role="radiogroup" aria-label={t("branchT")} className="grid gap-2.5 sm:grid-cols-2">
        {sorted.map((branch) => (
          <Choice
            key={branch.id}
            name="branch"
            value={String(branch.id)}
            checked={selectedId === branch.id}
            onChange={() => onSelect(branch.id)}
            icon={<StoreIcon />}
            title={branch.name[lang]}
            badge={
              <>
                {closest?.id === branch.id && (
                  <span className="rounded-full bg-grass px-2 pt-[3px] pb-px text-[11px] text-ox">
                    {t("nearest")}
                  </span>
                )}
                {!isOpenAt(branch.hours, now) && (
                  <span className="rounded-full bg-ox px-2 pt-[3px] pb-px text-[11px] text-cream">
                    {t("closedNowShort")}
                  </span>
                )}
              </>
            }
            detail={
              <span className="grid gap-0.5">
                {branch.address[lang] && <span>{branch.address[lang]}</span>}
                <span className="text-[12px] font-bold text-ox/80">
                  {hoursLine(branch.hours, locale, tf("midnight"))}
                </span>
                {branch.distance !== null && (
                  <span className="flex items-center gap-1 font-extrabold text-ox">
                    <PinIcon className="size-3.5 text-red" aria-hidden />
                    {distance(branch.distance)}
                  </span>
                )}
              </span>
            }
          />
        ))}
      </div>

      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** "Your order is cooked and delivered by …", once the area decides it. */
export function PreparedBy({
  branch,
  from,
  className,
}: {
  branch: Branch;
  /** The customer's pin, to say how far it is. */
  from: LatLng | null;
  className?: string;
}) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const distance = useDistance();
  const [measured] = byDistance([branch], from);
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border-[3px] border-ox bg-white p-3",
        className,
      )}
    >
      <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl border-[3px] border-ox bg-yolk text-ox">
        <StoreIcon className="size-5" />
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span className="text-[11px] font-extrabold tracking-[0.14em] text-mut">
          {t("preparedBy")}
        </span>
        <span className="text-[15px] font-extrabold text-ox">{branch.name[lang]}</span>
        {(branch.address[lang] || measured.distance !== null) && (
          <span className="text-[12.5px] font-semibold text-body">
            {[branch.address[lang], measured.distance !== null ? distance(measured.distance) : ""]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
      </span>
    </div>
  );
}
