"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/** An on/off setting with what it does written beside it. */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 rounded-2xl border-[3px] border-ox bg-white p-3.5",
        disabled && "opacity-60",
        className,
      )}
    >
      <div className="grid min-w-0 gap-1">
        <label htmlFor={id} className="cursor-pointer text-[14px] font-extrabold text-ox">
          {label}
        </label>
        {description && (
          <span id={`${id}-d`} className="text-[12.5px] leading-snug font-semibold text-body">
            {description}
          </span>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-d` : undefined}
        data-on={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-[26px] w-[46px] flex-none rounded-full border-[3px] border-ox transition-colors disabled:cursor-not-allowed",
          checked ? "bg-grass" : "bg-cream",
        )}
      >
        <span className="switch-knob" />
      </button>
    </div>
  );
}

/** Running / scheduled / ended, for something that is on between two days. */
export function periodState(
  enabled: boolean,
  from: string | null,
  until: string | null,
  today: string,
): "off" | "running" | "scheduled" | "ended" {
  if (!enabled) return "off";
  if (from && today < from) return "scheduled";
  if (until && today > until) return "ended";
  return "running";
}

const STATE_TONE = {
  off: "bg-cream text-mut",
  running: "bg-mint text-ox",
  scheduled: "bg-yolk text-ox",
  ended: "bg-white text-red",
} as const;

export function PeriodPill({
  state,
  label,
}: {
  state: keyof typeof STATE_TONE;
  label: string;
}) {
  return (
    <span className={cn("status-pill", STATE_TONE[state])}>
      <span
        aria-hidden
        className={cn(
          "size-[7px] rounded-full",
          state === "running" ? "bg-grass" : state === "ended" ? "bg-red" : "bg-sand",
        )}
      />
      {label}
    </span>
  );
}
