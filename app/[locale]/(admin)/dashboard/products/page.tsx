import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { WITHOUT_BADGE } from "@/lib/badges";
import {
  getBadgeChoices,
  getCategoryChoices,
  getProductPage,
  type ProductFilters,
} from "@/lib/data/catalogue";
import { ProductsTable } from "@/components/admin/catalogue/products-table";

/** The address bar is typed in by people too, so nothing in it is trusted. */
function readFilters(
  query: Record<string, string | string[] | undefined>,
): ProductFilters {
  const text = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value.trim().slice(0, 80) : "";
  };
  const status = text("status");
  const page = text("page");
  const badge = text("badge");
  return {
    q: text("q"),
    category: text("category"),
    badge:
      badge === WITHOUT_BADGE || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(badge)
        ? badge
        : "",
    status: status === "live" || status === "draft" ? status : "all",
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
  };
}

export default async function ProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission("products", "read");

  const filters = readFilters(await searchParams);
  const [result, categories, badges] = await Promise.all([
    getProductPage(filters),
    getCategoryChoices(),
    getBadgeChoices(),
  ]);
  return (
    <ProductsTable
      filters={filters}
      result={result}
      categories={categories}
      badges={badges}
    />
  );
}
