/**
 * Order money is counted in agorot, whole numbers, from the moment a price
 * leaves the database until it is shown or sent to the card company. Shekels
 * with decimals add up wrong (0.1 + 0.2), and agorot are what Lahza takes.
 */

/** 12.5 or "12.50" (a database decimal) → 1250. */
export function toAgorot(shekels: number | string | { toString(): string }) {
  const value = typeof shekels === "number" ? shekels : Number(String(shekels));
  if (!Number.isFinite(value)) throw new Error(`Not an amount: ${shekels}`);
  return Math.round(value * 100);
}

/** 1250 → 12.5, for the database. */
export const toShekels = (agorot: number) => agorot / 100;

/**
 * Discounts land on whole 10 agorot: the smallest coin there is, so a driver
 * can always give exact change.
 */
export const roundCoins = (agorot: number) => Math.round(agorot / 10) * 10;

/** `12 ₪`, `12.50 ₪`, `١٢٫٥٠ ₪`. */
export function formatAgorot(agorot: number, locale: string): string {
  const whole = agorot % 100 === 0;
  return `${new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(agorot / 100)} ₪`;
}
