import { setRequestLocale } from "next-intl/server";
import { isAllowed } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { inScope } from "@/lib/branches/scope";
import { getMenuSummary } from "@/lib/data/catalogue";
import { getOrderStats } from "@/lib/data/orders";
import { DashboardView } from "@/components/admin/dashboard/dashboard-view";

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ branch?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser();
  // `?branch=3`: one of the person's branches, or all of them.
  const { branch: raw } = await searchParams;
  const asked =
    typeof raw === "string" && /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null;
  const branch = asked && inScope(user.branches, asked) ? asked : null;

  const [menu, orders] = await Promise.all([
    isAllowed(user, "products", "read") ? getMenuSummary() : null,
    isAllowed(user, "orders", "read")
      ? getOrderStats(user.branches, branch)
      : null,
  ]);
  return <DashboardView menu={menu} orders={orders} branch={branch} />;
}
