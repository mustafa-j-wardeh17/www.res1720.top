import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requirePermission } from "@/lib/auth/session";
import { getBadgeChoices, getCategoryChoices } from "@/lib/data/catalogue";
import { ProductForm } from "@/components/admin/catalogue/product-form";

export default async function CreateProductPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission("products", "write");

  const [categories, badges] = await Promise.all([
    getCategoryChoices(),
    getBadgeChoices(),
  ]);
  if (categories.length > 0) {
    return <ProductForm categories={categories} badges={badges} />;
  }

  // Every product lives in a category, so the first one has to come first.
  const t = await getTranslations("admin");
  return (
    <div className="rounded-3xl border-4 border-dashed border-ox bg-cream2 px-5 py-[52px] text-center">
      <p className="display text-[32px] leading-none text-ox">
        {t("prodF.noCats")}
      </p>
      <Link
        href="/dashboard/create-product-category"
        className="btn btn-sm mt-5 bg-red text-white sh-5 btn-lift"
      >
        {t("cats.newBtn")}
      </Link>
    </div>
  );
}
