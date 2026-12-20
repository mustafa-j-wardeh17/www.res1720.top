"use client";

import { useEffect } from "react";
import { useUi } from "@/lib/store/ui";
import { cn } from "@/lib/utils";

/**
 * The single toast slot.
 *
 * On the storefront it sits above the raised mobile tab bar; in the console
 * there is no tab bar, so it drops to the bottom edge.
 */
export function ToastHost({
  variant = "site",
}: {
  variant?: "site" | "admin";
}) {
  const toast = useUi((s) => s.toast);
  const toastKey = useUi((s) => s.toastKey);
  const clearToast = useUi((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 2000);
    return () => clearTimeout(timer);
  }, [toast, toastKey, clearToast]);

  if (!toast) return null;

  return (
    <div
      key={toastKey}
      role="status"
      aria-live="polite"
      className={cn(
        "animate-[pop_0.28s_ease_both] fixed left-1/2 z-[1200] -translate-x-1/2 rounded-full border-4 border-yolk bg-ox px-[26px] pt-3.5 pb-[11px] text-[13px] font-extrabold tracking-[0.14em] whitespace-nowrap text-cream shadow-[0_10px_30px_rgb(0_0_0_/_0.3)]",
        // Rides `--tabbar-h` rather than a literal, so it clears the docked
        // cart sticker *and* the phone's home indicator on every device.
        variant === "site"
          ? "bottom-[calc(var(--tabbar-h)+14px)] dt:bottom-8"
          : "bottom-[26px]",
      )}
    >
      {toast}
    </div>
  );
}
