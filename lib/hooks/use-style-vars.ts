"use client";

import { useCallback, useEffect, useRef } from "react";

export type StyleVars = Record<string, string | number | undefined>;


export function useStyleVars<T extends HTMLElement = HTMLElement>(
  vars: StyleVars,
) {
  const nodeRef = useRef<T | null>(null);

  const ref = useCallback((node: T | null) => {
    nodeRef.current = node;
  }, []);

  useEffect(() => {
    setStyleVars(nodeRef.current, vars);
  });

  return ref;
}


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
