import type { Locale, Product, ProductOption } from "@/lib/types";

/**
 * Everything that turns "this burger, 200g" into a price, a label and a cart
 * key. The menu card, the drawer and the WhatsApp message all come through
 * here, so they cannot disagree about what was ordered or what it costs.
 */

/**
 * The chosen option of every group, in group order. A group with no match in
 * `optionIds` falls back to its default.
 */
export function pickOptions(
  product: Product,
  optionIds: string[] = [],
): ProductOption[] {
  return (product.optionGroups ?? []).map(
    ({ options }) =>
      options.find((o) => optionIds.includes(o.id)) ??
      options.find((o) => o.isDefault) ??
      options[0],
  );
}

/** Price of one unit. Without `options`, the price as first shown on a card. */
export function unitPrice(
  product: Product,
  options: ProductOption[] = pickOptions(product),
): number {
  return options.reduce((sum, o) => sum + o.priceDelta, product.price);
}

/** `200g`, or `200g · Brioche` when an item has several groups. */
export function optionsLabel(options: ProductOption[], lang: Locale): string {
  return options.map((o) => o.name[lang]).join(" · ");
}

/** `bf6:w200` — the same burger in two weights is two separate cart lines. */
export function lineKey(product: Product, options: ProductOption[]): string {
  return [product.id, ...options.map((o) => o.id)].join(":");
}

export function parseLineKey(key: string): {
  productId: string;
  optionIds: string[];
} {
  const [productId, ...optionIds] = key.split(":");
  return { productId, optionIds };
}
