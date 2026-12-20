import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { visibleBranches } from "@/lib/branches/scope";
import { branchNames } from "@/lib/data/branches";
import { getOrderDetail } from "@/lib/data/orders";
import { refreshOrderPayments } from "@/lib/orders/payments";
import { OrderDetailView } from "@/components/admin/orders/order-detail";

export default async function OrderPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: raw } = await params;
  setRequestLocale(locale);
  const user = await requirePermission("orders", "read");
  if (!/^[1-9]\d{0,9}$/.test(raw)) notFound();
  const id = Number(raw);

  // Another branch's order is "not found": its number reveals nothing more.
  let order = await getOrderDetail(id, user.branches);
  if (!order) notFound();
  if (order.status === "awaitingPayment") {
    await refreshOrderPayments(id, { notCheckedFor: 15_000 }).catch((error) =>
      console.error("Payment check failed:", error),
    );
    order = (await getOrderDetail(id, user.branches)) ?? order;
  }
  // Where it can be handed to: the person's other open branches.
  const branches = visibleBranches(user.branches, await branchNames()).filter(
    (branch) => branch.active || branch.id === order.branch?.id,
  );
  return <OrderDetailView order={order} branches={branches} />;
}
