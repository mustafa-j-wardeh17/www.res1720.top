"use client";

import { cn } from "@/lib/utils";

/** Submit, with a spinner and other words while the server is working. */
export function SubmitButton({
  busy,
  busyLabel,
  disabled,
  className,
  children,
}: {
  busy: boolean;
  busyLabel: string;
  /** Nothing to send yet. */
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      className={cn(
        "btn btn-sm bg-red text-white sh-5 btn-lift",
        disabled
          ? "disabled:pointer-events-none disabled:opacity-45"
          : "disabled:opacity-80",
        className,
      )}
    >
      {busy ? busyLabel : children}
      {busy && (
        <span
          aria-hidden
          className="size-4 animate-[spin_0.7s_linear_infinite] rounded-full border-[3px] border-white/40 border-t-white"
        />
      )}
    </button>
  );
}
