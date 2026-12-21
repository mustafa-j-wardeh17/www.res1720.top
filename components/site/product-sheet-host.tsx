"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { SHEET_PARAM, useUi } from "@/lib/store/ui";
import { useProducts } from "./menu-provider";

/** The sheet's code arrives when it is first wanted, not with every page. */
const loadSheet = () => import("./product-sheet");
const ProductSheet = dynamic(loadSheet, { ssr: false });

/**
 * Where the product sheet lives, on every storefront page.
 *
 * - Keeps the last dish mounted after closing, so the sheet can slide away,
 *   and mounts a newly opened one closed, opening it a frame later so it
 *   slides in.
 * - The address carries the open dish (?item=12): a shared link opens it, and
 *   the back button closes it (lib/store/ui.ts pushes the entry).
 */
export function ProductSheetHost() {
  const products = useProducts();
  const sheet = useUi((s) => s.sheet);
  const [shown, setShown] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  // Wanted → mount it (closed) → open it next frame. Unwanted → slide away.
  if (sheet && sheet !== shown) {
    setShown(sheet);
    setOpen(false);
  }
  if (!sheet && open) setOpen(false);
  useEffect(() => {
    if (!sheet) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setOpen(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [sheet]);

  // The address as the page opens, and on back/forward.
  useEffect(() => {
    const sync = () => {
      const id = new URL(window.location.href).searchParams.get(SHEET_PARAM);
      const wanted = id && products.has(id) ? id : null;
      if (wanted !== useUi.getState().sheet) {
        useUi.setState({ sheet: wanted, sheetPushed: false });
      }
    };
    sync();
    window.addEventListener("popstate", sync);
    // Warm the code while the browser is idle, so the first tap is instant.
    const idle = window.requestIdleCallback?.(() => void loadSheet(), { timeout: 4000 });
    return () => {
      window.removeEventListener("popstate", sync);
      if (idle) window.cancelIdleCallback?.(idle);
    };
  }, [products]);

  const product = shown ? products.get(shown) : undefined;
  if (!product) return null;
  return <ProductSheet key={product.id} product={product} open={open && sheet === shown} />;
}
