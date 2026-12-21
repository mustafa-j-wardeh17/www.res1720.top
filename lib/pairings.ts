import type { Product } from "@/lib/types";
import { unitPrice } from "@/lib/product-options";

/**
 * What to offer next to a bag or a dish: things from the categories it does
 * not have yet, cheapest first, which on a burger menu are the fries, the dips
 * and the drinks, without the owner having to mark anything. Only items that
 * can go in the bag in one tap (no choices to make), and none already there.
 */
export function pairings(
  products: Iterable<Product>,
  have: { cats: Iterable<string>; ids: Iterable<string> },
  max = 6,
): Product[] {
  const cats = new Set(have.cats);
  const ids = new Set(have.ids);
  const picked: Product[] = [];
  const perCat = new Map<string, number>();

  const candidates = [...products]
    .filter(
      (p) =>
        !cats.has(p.cat) && !ids.has(p.id) && !(p.optionGroups?.length ?? 0),
    )
    .sort((a, b) => unitPrice(a) - unitPrice(b));

  // Two from a category at most, so a row is not all dips.
  for (const p of candidates) {
    const n = perCat.get(p.cat) ?? 0;
    if (n >= 2) continue;
    perCat.set(p.cat, n + 1);
    picked.push(p);
    if (picked.length >= max) break;
  }
  return picked;
}
