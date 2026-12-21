import "server-only";
import { getShop } from "@/lib/data/shop";
import { readOrderSettingsHot } from "@/lib/orders/rules";
import type { Ordering } from "@/components/site/order-status";

/** What the "open now?" strip (components/site/order-status.tsx) needs. */
export async function getOrdering(locale: string): Promise<Ordering> {
  const [shop, settings] = await Promise.all([getShop(locale), readOrderSettingsHot()]);
  return {
    open: settings.ordersOpen,
    hours: shop.hours,
    pickup: settings.pickupEnabled,
  };
}
