"use client";

import { useCallback, useEffect, useRef } from "react";

export type StyleVars = Record<string, string | number | undefined>;

/**
 * Write CSS custom properties onto an element **through the CSSOM**.
 *
 * Why this exists: the Content-Security-Policy forbids inline styles
 * (`style-src` has no 'unsafe-inline' in production), and the project rule is
 * that no component carries a `style` attribute. Static styling is therefore
 * all classes — but a handful of values are genuinely continuous: scroll
 * progress, cursor position, meter widths, the nav pill's geometry.
 *
 * `element.style.setProperty()` is a scripted CSSOM mutation, which CSP does
 * not govern, so those values stay dynamic without weakening the policy. The
 * matching `var()` consumers live in the "DYNAMIC STATE" block of
 * app/globals.css.
 *
 * Returns a callback ref: attach it with `ref={setVars}` and the properties are
 * applied after every render, including the first.
 */
export function useStyleVars<T extends HTMLElement = HTMLElement>(
  vars: StyleVars,
) {
  const nodeRef = useRef<T | null>(null);

  const ref = useCallback((node: T | null) => {
    nodeRef.current = node;
  }, []);

  // Intentionally un-keyed: callers pass fresh object literals, and re-applying
  // a few custom properties after a render is cheaper than serialising them to
  // build a dependency key.
  useEffect(() => {
    setStyleVars(nodeRef.current, vars);
  });

  return ref;
}

/**
 * Imperative variant for animation loops that must not trigger a React render
 * (the cursor ring and the scroll-progress bar run at frame rate).
 */
export function setStyleVars(
  node: HTMLElement | null | undefined,
  vars: StyleVars,
): void {
  if (!node) return;
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined || value === null) node.style.removeProperty(key);
    else node.style.setProperty(key, String(value));
  }
}
