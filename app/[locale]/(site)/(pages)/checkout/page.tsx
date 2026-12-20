import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { requestTime } from "@/lib/clock";
import { getShop } from "@/lib/data/shop";
import { openBranches } from "@/lib/data/branches";
import { pickupBranches, servedAreas } from "@/lib/branches/route";
import {
  activeAreas,
  cardReady,
  offerEnds,
  paymentKeys,
  pricingRules,
  readOrderSettings,
} from "@/lib/orders/rules";
import { Kicker } from "@/components/site/primitives";
import { CheckoutView } from "@/components/site/checkout/checkout-view";
import type { CheckoutConfig } from "@/components/site/checkout/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "checkout" });
  return { title: t("meta"), robots: { index: false, follow: false } };
}

/**
 * Checkout. Everything that decides a price is read fresh here — discounts,
 * delivery areas, payment methods — and checked again when the order arrives.
 */
export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("checkout");

  const [settings, allAreas, shop, branches] = await Promise.all([
    readOrderSettings(),
    activeAreas(),
    getShop(locale),
    openBranches(),
  ]);
  const keys = paymentKeys(settings);
  const config: CheckoutConfig = {
    // Every branch closed means nowhere to cook: the same as paused.
    ordersOpen: settings.ordersOpen && branches.length > 0,
    pickup: settings.pickupEnabled && pickupBranches(branches).length > 0,
    cash: settings.cashEnabled,
    card: cardReady(settings),
    testMode: keys.mode === "test",
    areas: servedAreas(allAreas, branches),
    branches,
    rules: await pricingRules(settings),
    ends: offerEnds(settings),
    hours: shop.hours,
    serverNow: requestTime(),
    phone: shop.phone,
    whatsapp: shop.whatsapp,
  };

  return (
    <section className="sec-t-md sec-b">
      <div className="shell grid gap-[clamp(18px,2.6vw,30px)]">
        <header className="grid justify-items-start gap-3">
          <Kicker>{t("kicker")}</Kicker>
          <h1 className="display ink-3 cast-5 text-[clamp(40px,6vw,76px)] leading-[0.92] text-red">
            {t("title")}
          </h1>
        </header>
        <CheckoutView config={config} />
      </div>
    </section>
  );
}
