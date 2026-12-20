import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { nextCategoryOrder } from "@/lib/data/catalogue";
import { CategoryForm } from "@/components/admin/catalogue/category-form";

export default async function CreateProductCategoryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission("categories", "write");
  return <CategoryForm nextOrder={await nextCategoryOrder()} />;
}
