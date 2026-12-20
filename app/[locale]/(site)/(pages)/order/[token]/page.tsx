import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getShop } from "@/lib/data/shop";
import { refreshOrderPayments } from "@/lib/orders/payments";
import { orderIdByToken, trackOrder } from "@/lib/orders/track";
import { OrderView } from "@/components/site/order/order-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "order" });
  return {
    title: t("meta"),
    robots: { index: false, follow: false },
    // The link is the key to the order: never pass it on.
    referrer: "no-referrer",
  };
}

/** A customer's own order: its progress, and paying for it if that is left. */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; token: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ locale, token }, { from }] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);

  const id = await orderIdByToken(token);
  if (!id) notFound();

  let order = await trackOrder(id);
  if (order?.status === "awaitingPayment") {
    // Back from Lahza, or here again later: ask how the payment went.
    await refreshOrderPayments(id, { notCheckedFor: 5_000 }).catch((error) =>
      console.error("Payment check failed:", error),
    );
    order = await trackOrder(id);
  }
  if (!order) notFound();
  const shop = await getShop(locale);

  return (
    <section className="sec-t-md sec-b">
      <div className="shell">
        <div className="mx-auto max-w-[1000px]">
          <OrderView
          order={order}
          token={token}
          fromPayment={from === "payment"}
            // The branch's own WhatsApp when it has one: they have the order.
            whatsapp={order.branch?.whatsapp ?? shop.whatsapp}
          />
        </div>
      </div>
    </section>
  );
}
