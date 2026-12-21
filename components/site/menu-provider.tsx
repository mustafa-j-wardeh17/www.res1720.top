"use client";

import { createContext, useContext, useMemo } from "react";
import type { CartLine, Product } from "@/lib/types";
import { resolveLines, useCart } from "@/lib/store/cart";

const ProductsContext = createContext<Map<string, Product>>(new Map());
const SaleContext = createContext<Record<string, number>>({});

export function MenuProvider({
  products,
  sale = {},
  children,
}: {
  products: Product[];
  sale?: Record<string, number>;
  children: React.ReactNode;
}) {
  const byId = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );
  return (
    <ProductsContext value={byId}>
      <SaleContext value={sale}>{children}</SaleContext>
    </ProductsContext>
  );
}

/** Every live product, by id. */
export const useProducts = () => useContext(ProductsContext);

/** Percent off a product today; 0 when it is not on sale. */
export function useSalePercent(productId: string): number {
  return useContext(SaleContext)[productId] ?? 0;
}

/** Every product on sale today. */
export const useSale = () => useContext(SaleContext);

/** Empty until the saved bag has been read, so the first render matches SSR. */
export function useCartLines(): CartLine[] {
  const products = useContext(ProductsContext);
  const items = useCart((s) => s.items);
  const hydrated = useCart((s) => s.hydrated);
  return useMemo(
    () => (hydrated ? resolveLines(items, products) : []),
    [hydrated, items, products],
  );
}
