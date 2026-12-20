import { after } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { visibleBranches } from "@/lib/branches/scope";
import { branchNames } from "@/lib/data/branches";
import { getOrderPage, type OrderFilters, type OrderTab } from "@/lib/data/orders";
import { sweepSoon } from "@/lib/orders/payments";
import { ORDER_STATUSES } from "@/lib/orders/status";
import { OrdersView } from "@/components/admin/orders/orders-view";

const TABS: string[] = ["all", "active", ...ORDER_STATUSES];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The address bar is typed in by people too, so nothing in it is trusted. */
function readFilters(query: Record<string, string | string[] | undefined>): OrderFilters {
  const text = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value.trim().slice(0, 80) : "";
  };
  const tab = text("tab");
  const pay = text("pay");
  const type = text("type");
  const page = text("page");
  const branch = text("branch");
  return {
    tab: (TABS.includes(tab) ? tab : "active") as OrderTab,
    q: text("q"),
    pay: pay === "cash" || pay === "card" ? pay : "all",
    type: type === "delivery" || type === "pickup" ? type : "all",
    from: DAY.test(text("from")) ? text("from") : "",
    to: DAY.test(text("to")) ? text("to") : "",
    // Checked against the person's branches by the query itself.
    branch: /^[1-9]\d{0,9}$/.test(branch) ? Number(branch) : null,
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
  };
}

export default async function OrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePermission("orders", "read");
  // Someone is looking at the orders: a good moment to chase open card payments.
  after(() => sweepSoon());
  const filters = readFilters(await searchParams);
  const [result, branches] = await Promise.all([
    getOrderPage(filters, user.branches),
    branchNames(),
  ]);
  return (
    <OrdersView
      filters={filters}
      result={result}
      // The branch filter lists only the person's own branches.
      branches={visibleBranches(user.branches, branches)}
    />
  );
}
