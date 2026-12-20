"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { CartLine, Product, ProductOption } from "@/lib/types";
import { toAgorot } from "@/lib/money";
import {
  lineKey,
  parseLineKey,
  pickOptions,
  unitPrice,
} from "@/lib/product-options";

interface CartState {
  /**
   * Line key → quantity, where the key is the product id plus its chosen
   * options (see `lineKey`). Stored as a map so persistence stays tiny.
   */
  items: Record<string, number>;
  open: boolean;
  /** Product id that was just added — drives the transient "ADDED ✓" label. */
  lastAdded: string | null;
  hydrated: boolean;

  add: (product: Product, qty: number, options: ProductOption[]) => void;
  step: (key: string, delta: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  clearLastAdded: () => void;
  markHydrated: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: {},
      open: false,
      lastAdded: null,
      hydrated: false,

      add: (product, qty, options) =>
        set((s) => {
          const key = lineKey(product, options);
          return {
            items: { ...s.items, [key]: (s.items[key] ?? 0) + qty },
            lastAdded: product.id,
          };
        }),

      step: (key, delta) =>
        set((s) => {
          const next = { ...s.items };
          const value = (next[key] ?? 0) + delta;
          if (value < 1) delete next[key];
          else next[key] = value;
          return { items: next };
        }),

      remove: (key) =>
        set((s) => {
          const next = { ...s.items };
          delete next[key];
          return { items: next };
        }),

      clear: () => set({ items: {} }),
      setOpen: (open) => set({ open }),
      clearLastAdded: () => set({ lastAdded: null }),
      markHydrated: () => set({ hydrated: true }),
    }),
    {
      name: "sf_cart",
      storage: createJSONStorage(() => localStorage),
      // The drawer state and the transient badge are session UI, not data.
      // The customer's details live in their own store: lib/store/customer.ts.
      partialize: (s) => ({ items: s.items }),
      // Components read `hydrated` to avoid rendering a persisted count during
      // SSR, which would mismatch the server HTML.
      onRehydrateStorage: () => (state) => state?.markHydrated(),
    },
  ),
);

/* ── Derived values ──────────────────────────────────────────────────────── */

/**
 * Resolve the key→qty map into full product lines.
 *
 * Lines whose product or option is no longer on the menu are dropped rather
 * than swapped for something else: a customer who saved a 200g burger should
 * never find it quietly turned into a 120g one. A key with fewer options than
 * the product has comes from before the owner added one, and means its default.
 */
export function resolveLines(
  items: Record<string, number>,
  products: Map<string, Product>,
): CartLine[] {
  return Object.entries(items).flatMap(([key, qty]) => {
    const { productId, optionIds } = parseLineKey(key);
    const product = products.get(productId);
    if (!product) return [];

    const options = pickOptions(product, optionIds);
    if (!optionIds.every((id) => options.some((o) => o.id === id))) return [];

    return [{ key, product, options, unitPrice: unitPrice(product, options), qty }];
  });
}

export const countOf = (lines: CartLine[]): number =>
  lines.reduce((sum, line) => sum + line.qty, 0);

/** The bag as the checkout prices it: keys, agorot and quantities. */
export const pricedLines = (lines: CartLine[]) =>
  lines.map((line) => ({
    productId: line.product.id,
    unit: toAgorot(line.unitPrice),
    qty: line.qty,
  }));
