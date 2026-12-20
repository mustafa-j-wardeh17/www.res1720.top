import type { PricingRules } from "@/lib/pricing";
import type { OpenBranch } from "@/lib/data/branches";
import type { Bilingual, OpeningHours } from "@/lib/types";

/** What the checkout page is told by the server, fresh on every visit. */
export interface CheckoutConfig {
  /** The owner's switch for online orders. */
  ordersOpen: boolean;
  pickup: boolean;
  cash: boolean;
  /** Card payments are on and a Lahza key is set. */
  card: boolean;
  /** The Lahza key is a test key: no real card is charged. */
  testMode: boolean;
  /** Only those a branch delivers to right now. */
  areas: { id: number; name: Bilingual; fee: number; branchId: number | null }[];
  /** Branches taking orders now, in the owner's order. */
  branches: OpenBranch[];
  rules: PricingRules;
  /** The last day of each running offer, `2026-12-31`, or null. */
  ends: {
    order: string | null;
    products: string | null;
    freeDelivery: string | null;
  };
  hours: OpeningHours | null;
  /** The server's clock, to correct the phone's. */
  serverNow: number;
  /** As printed, for "call us". */
  phone: string;
  whatsapp: string;
}
