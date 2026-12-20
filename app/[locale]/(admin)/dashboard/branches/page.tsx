import { setRequestLocale } from "next-intl/server";
import { getBranchesView } from "@/lib/data/branches";
import { BranchesView } from "@/components/admin/branches/branches-view";

export default async function BranchesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Owner only: `getBranchesView` checks.
  return <BranchesView branches={await getBranchesView()} />;
}
