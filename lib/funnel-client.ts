"use client";

import type { FunnelStep } from "@/lib/generated/prisma/enums";

/**
 * Tells the server a visit reached a step of the way to an order (lib/funnel.ts).
 * Once per step per browser session, sent as a beacon so it never holds up
 * the page. Nothing identifies the visitor: the server only adds one to the
 * day's count.
 */
export function track(step: FunnelStep) {
  if (typeof window === "undefined") return;
  const key = `sf_funnel_${step}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // Storage off (private mode on some phones): count anyway, at most once
    // per page load.
    const sent = ((window as { sfFunnel?: Set<string> }).sfFunnel ??= new Set());
    if (sent.has(step)) return;
    sent.add(step);
  }
  const body = JSON.stringify({ step });
  if (!navigator.sendBeacon?.("/api/funnel", new Blob([body], { type: "application/json" }))) {
    void fetch("/api/funnel", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  }
}
