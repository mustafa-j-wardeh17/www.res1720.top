import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { getCustomerPage, type CustomerFilters } from "@/lib/data/orders";
import { CustomersView } from "@/components/admin/customers/customers-view";

function readFilters(query: Record<string, string | string[] | undefined>): CustomerFilters {
  const text = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value.trim().slice(0, 80) : "";
  };
  const sort = text("sort");
  const page = text("page");
  return {
    q: text("q"),
    sort: sort === "orders" || sort === "spent" || sort === "new" ? sort : "recent",
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
  };
}

export default async function CustomersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePermission("customers", "read");
  const filters = readFilters(await searchParams);
  return (
    <CustomersView
      filters={filters}
      result={await getCustomerPage(filters, user.branches)}
    />
  );
}
