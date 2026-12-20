import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { getPageSettings } from "@/lib/data/pages";
import { TABS } from "@/lib/page-settings";
import { SITE_URL } from "@/lib/seo";
import { CustomizationView } from "@/components/admin/customization/customization-view";

export default async function CustomizationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission("customization", "read");

  const { page } = await searchParams;
  return (
    <CustomizationView
      settings={await getPageSettings()}
      initialTab={TABS.find(({ key }) => key === page)?.key ?? "home"}
      siteHost={SITE_URL.host}
    />
  );
}
