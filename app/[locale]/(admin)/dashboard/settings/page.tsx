import { setRequestLocale } from "next-intl/server";
import { requestBaseUrl } from "@/lib/auth/request";
import { requireUser } from "@/lib/auth/session";
import { getOwnAccount } from "@/lib/data/users";
import {
  getAreasView,
  getDiscountProducts,
  getOrderSettingsView,
} from "@/lib/data/order-settings";
import {
  SettingsView,
  type ShopSettings,
} from "@/components/admin/settings/settings-view";
import { OWNER_TABS, SETTINGS_TABS } from "@/components/admin/settings/tabs";
import { branchNames } from "@/lib/data/branches";

export default async function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await requireUser();
  const owner = user.role === "owner";
  // The shop's ordering rules are the owner's alone.
  const shop: ShopSettings | null = owner
    ? await Promise.all([
        getOrderSettingsView(),
        getAreasView(),
        getDiscountProducts(),
        requestBaseUrl(),
        branchNames(),
      ]).then(([settings, areas, products, base, branches]) => ({
        settings,
        areas,
        branches,
        products,
        webhookUrl: `${base}/api/payments/lahza/webhook`,
      }))
    : null;

  const { tab } = await searchParams;
  const initialTab =
    SETTINGS_TABS.find(
      (key) => key === tab && (owner || !OWNER_TABS.includes(key)),
    ) ?? "account";
  return (
    <SettingsView
      // Anyone signed in, about themselves: `getOwnAccount` checks.
      account={await getOwnAccount()}
      initialTab={initialTab}
      shop={shop}
    />
  );
}
