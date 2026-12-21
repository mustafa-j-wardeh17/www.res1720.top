"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { track } from "@/lib/funnel-client";

/** Counts the visit, and a look at the menu (lib/funnel.ts), once a session each. */
export function FunnelVisit() {
  const pathname = usePathname();
  useEffect(() => {
    track("visit");
    if (pathname.startsWith("/menu")) track("view");
  }, [pathname]);
  return null;
}
