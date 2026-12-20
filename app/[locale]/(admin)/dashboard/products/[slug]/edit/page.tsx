import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requirePermission } from "@/lib/auth/session";
import {
  getBadgeChoices,
  getCategoryChoices,
  getProductRecord,
} from "@/lib/data/catalogue";
import { ProductForm } from "@/components/admin/catalogue/product-form";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  await requirePermission("products", "edit");

  const [product, categories, badges] = await Promise.all([
    getProductRecord(slug),
    getCategoryChoices(),
    getBadgeChoices(),
  ]);
  if (!product) return redirect({ href: "/dashboard/products", locale });
  return (
    <ProductForm existing={product} categories={categories} badges={badges} />
  );
}
