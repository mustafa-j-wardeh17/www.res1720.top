import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requirePermission } from "@/lib/auth/session";
import { getCategoryRecord } from "@/lib/data/catalogue";
import { CategoryForm } from "@/components/admin/catalogue/category-form";

export default async function EditProductCategoryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  await requirePermission("categories", "edit");

  const category = await getCategoryRecord(slug);
  if (!category) {
    return redirect({ href: "/dashboard/product-categories", locale });
  }
  return <CategoryForm existing={category} />;
}
