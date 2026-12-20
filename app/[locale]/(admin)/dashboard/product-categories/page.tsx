import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { getCategoryRows } from "@/lib/data/catalogue";
import { CategoriesTable } from "@/components/admin/catalogue/categories-table";

export default async function ProductCategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission("categories", "read");
  return <CategoriesTable categories={await getCategoryRows()} />;
}
