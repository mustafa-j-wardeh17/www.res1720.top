"use client";

import { Link } from "@/i18n/navigation";
import { useStyleVars } from "@/lib/hooks/use-style-vars";
import { cn } from "@/lib/utils";
import { EyeIcon, PencilIcon, TrashIcon } from "@/components/ui/icons";

/**
 * Shared console furniture. Kept in one file so the panels, meters and status
 * pills used across the dashboard, tables and forms cannot drift apart.
 */

/** Page heading + optional action cluster. */
export function PageHead({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-[18px]">
      <div>
        <h1 className="display text-[clamp(34px,4.2vw,58px)] leading-[0.94] text-ox">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2 max-w-[620px] text-[14.5px] leading-normal font-semibold text-body">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
    </div>
  );
}

/** The little EN / ع tag that prefixes each bilingual field label. */
export function LangTag({ lang }: { lang: "en" | "ar" }) {
  return (
    <span
      className={cn(
        "rounded-md px-1.5 pt-[3px] pb-px text-[9.5px] tracking-[0.14em]",
        lang === "en" ? "bg-ox text-yolk" : "bg-red text-white",
      )}
    >
      {lang === "en" ? "EN" : "ع"}
    </span>
  );
}

/** A single bar in a KPI sparkline — height comes through a CSS variable. */
export function MeterBar({
  height,
  className,
}: {
  height: number;
  className?: string;
}) {
  const ref = useStyleVars<HTMLSpanElement>({ "--sf-h": `${height}%` });
  return (
    <span
      ref={ref}
      className={cn("meter-bar flex-1 rounded-t", className)}
    />
  );
}

/** Horizontal progress track (top sellers). */
export function MeterTrack({
  percent,
  barClassName,
}: {
  percent: number;
  barClassName?: string;
}) {
  const ref = useStyleVars<HTMLSpanElement>({ "--sf-w": `${percent}%` });
  return (
    <span className="meter-track block h-2 overflow-hidden rounded-full bg-ox/14">
      <span ref={ref} className={barClassName} />
    </span>
  );
}

/** LIVE / DRAFT pill with its state dot. */
export function StatusPill({
  live,
  label,
}: {
  live: boolean;
  label: string;
}) {
  return (
    <span
      className={cn(
        "status-pill text-ox",
        live ? "bg-mint" : "bg-cream",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-[7px] rounded-full",
          live ? "bg-grass" : "bg-sand",
        )}
      />
      {label}
    </span>
  );
}

/** Empty-state block shown when filters match nothing. */
export function EmptyState({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="px-5 py-[52px] text-center">
      <p className="display text-[32px] leading-none text-ox">{title}</p>
      <button
        type="button"
        onClick={onAction}
        className="btn mt-4 rounded-full bg-ox px-[22px] pt-3 pb-[9px] text-[12px] tracking-[0.14em] text-cream hover:bg-red"
      >
        {actionLabel}
      </button>
    </div>
  );
}

/** Prev / Next footer for the two data tables. */
export function Pagination({
  label,
  canPrev,
  canNext,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
}: {
  label: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel: string;
  nextLabel: string;
}) {
  const button =
    "rounded-full border-[3px] border-ox bg-cream2 px-[18px] pt-[9px] pb-1.5 text-[11.5px] font-extrabold tracking-[0.12em] text-ox transition-opacity disabled:opacity-40";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t-4 border-ox bg-cream px-[18px] py-3.5">
      <span className="text-[12px] font-bold tracking-[0.1em] text-mut">
        {label}
      </span>
      <div className="flex gap-2">
        <button type="button" onClick={onPrev} disabled={!canPrev} className={button}>
          {prevLabel}
        </button>
        <button type="button" onClick={onNext} disabled={!canNext} className={button}>
          {nextLabel}
        </button>
      </div>
    </div>
  );
}

/** "VIEW ONLY", on pages someone may open but not change. */
export function ViewOnlyPill({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border-[3px] border-ox bg-cream2 px-4 pt-[11px] pb-2 text-[12px] font-extrabold tracking-[0.1em] text-ox sh-3">
      <EyeIcon className="size-4" />
      {label}
    </span>
  );
}

/**
 * The round row actions: toggle status, edit, delete. Each is drawn only if its
 * handler is given, so a table leaves out what the person may not do.
 */
export function RowActions({
  onToggle,
  onDelete,
  editHref,
  labels,
}: {
  onToggle?: () => void;
  onDelete?: () => void;
  editHref?: string;
  labels: { toggle: string; edit: string; delete: string };
}) {
  return (
    <span className="flex justify-self-end gap-1.5">
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          title={labels.toggle}
          aria-label={labels.toggle}
          className="icon-btn bg-cream text-ox hover:bg-yolk"
        >
          <EyeIcon className="size-[15px]" />
        </button>
      )}
      {editHref && (
        <Link
          href={editHref}
          title={labels.edit}
          aria-label={labels.edit}
          className="icon-btn bg-yolk text-ox hover:bg-ox hover:text-yolk"
        >
          <PencilIcon className="size-[15px]" />
        </Link>
      )}
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          title={labels.delete}
          aria-label={labels.delete}
          className="icon-btn bg-red text-white hover:bg-ox"
        >
          <TrashIcon className="size-[15px]" />
        </button>
      )}
    </span>
  );
}
