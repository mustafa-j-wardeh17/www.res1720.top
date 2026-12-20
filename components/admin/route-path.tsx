"use client";

import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Echoes the current route, locale prefix stripped.
 *
 * The source design showed this so whoever wires the backend can see exactly
 * which endpoint each screen belongs to — worth keeping.
 */
export function AdminRoutePath({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <span dir="ltr" className={cn("font-mono", className)}>
      {pathname}
    </span>
  );
}
