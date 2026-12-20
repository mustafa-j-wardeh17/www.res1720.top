"use client";

import { useLayoutEffect } from "react";
import { useMotion } from "@/components/site/motion-provider";

/**
 * Brings the window to the top when a page loader comes up.
 *
 * Next.js moves the window to the new page only when that page arrives, not
 * when its loader does, so a link followed from halfway down a long page put
 * the spinner far above the window: the visitor saw an empty band and the
 * footer, and nothing to say anything was happening. A layout effect, so the
 * loader is never painted out of view first.
 */
export function LoaderTop() {
  const { scrollTo } = useMotion();
  useLayoutEffect(() => {
    if (window.scrollY === 0) return;
    // Through Lenis on the storefront, so it does not glide back down.
    scrollTo(0, { smooth: false });
    // The console has no Lenis.
    if (window.scrollY !== 0) window.scrollTo({ top: 0, behavior: "instant" });
  }, [scrollTo]);
  return null;
}
