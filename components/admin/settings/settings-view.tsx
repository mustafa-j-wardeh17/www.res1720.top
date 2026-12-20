"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { OwnAccount } from "@/lib/data/users";
import type {
  AreaView,
  DiscountProduct,
  OrderSettingsView,
} from "@/lib/data/order-settings";
import { panelId, TabRail, tabId } from "@/components/admin/tab-rail";
import { PageHead } from "@/components/admin/ui";
import { AccountTab } from "./account-tab";
import { DevicesTab } from "./devices-tab";
import { PasswordTab } from "./password-tab";
import type { BranchName } from "@/lib/data/branches";
import { DeliveryTab } from "./delivery-tab";
import { DiscountsTab } from "./discounts-tab";
import { OrderingTab } from "./ordering-tab";
import { OWNER_TABS, SETTINGS_TABS, type SettingsTab } from "./tabs";
import { TwoFactorTab } from "./two-factor-tab";

/** The shop's ordering rules: given to the owner only. */
export interface ShopSettings {
  settings: OrderSettingsView;
  areas: AreaView[];
  /** For the delivery areas' "delivered by" choice. */
  branches: BranchName[];
  products: DiscountProduct[];
  webhookUrl: string;
}

/**
 * Everyone's own account; and for the owner, how the shop takes orders.
 * Managing other people's accounts is the staff page.
 */
export function SettingsView({
  account,
  initialTab,
  shop,
}: {
  account: OwnAccount;
  initialTab: SettingsTab;
  shop: ShopSettings | null;
}) {
  const t = useTranslations("admin.settings");
  const [tab, setTab] = useState(initialTab);

  const select = (next: SettingsTab) => {
    setTab(next);
    // Keeps the tab across a refresh without asking the server for anything.
    window.history.replaceState(null, "", `?tab=${next}`);
  };

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead title={t("t")} subtitle={t("sub")} />
      <TabRail
        tabs={SETTINGS_TABS.filter((key) => shop || !OWNER_TABS.includes(key)).map((key) => ({
          key,
          label: t(`tabs.${key}`),
        }))}
        active={tab}
        label={t("t")}
        onSelect={select}
      />
      <div
        role="tabpanel"
        id={panelId(tab)}
        aria-labelledby={tabId(tab)}
        className="grid min-w-0 gap-[clamp(14px,1.8vw,20px)]"
      >
        {tab === "account" && <AccountTab account={account} />}
        {tab === "password" && <PasswordTab username={account.username} />}
        {tab === "2fa" && <TwoFactorTab status={account.twoFactor} />}
        {tab === "devices" && <DevicesTab devices={account.devices} />}
        {shop && tab === "ordering" && (
          <OrderingTab settings={shop.settings} webhookUrl={shop.webhookUrl} />
        )}
        {shop && tab === "delivery" && (
          <DeliveryTab settings={shop.settings} areas={shop.areas} branches={shop.branches} />
        )}
        {shop && tab === "discounts" && (
          <DiscountsTab settings={shop.settings} products={shop.products} />
        )}
      </div>
    </div>
  );
}
