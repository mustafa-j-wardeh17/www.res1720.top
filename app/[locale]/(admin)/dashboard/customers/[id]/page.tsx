import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { getCustomerDetail } from "@/lib/data/orders";
import { CustomerDetailView } from "@/components/admin/customers/customer-detail";

export default async function CustomerPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePermission("customers", "read");
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const customer = await getCustomerDetail(Number(id), user.branches);
  if (!customer) notFound();
  return <CustomerDetailView customer={customer} />;
}
