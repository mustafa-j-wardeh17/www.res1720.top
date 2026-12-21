import { cookies, headers } from "next/headers";
import { setRequestLocale } from "next-intl/server";
import { getMenu } from "@/lib/data/menu";
import { getShop } from "@/lib/data/shop";
import { pricingRules, readOrderSettingsHot } from "@/lib/orders/rules";
import { PWA_LAUNCH_HEADER } from "@/lib/pwa";
import { MenuProvider } from "@/components/site/menu-provider";
import { ClockProvider } from "@/components/clock";
import { requestTime } from "@/lib/clock";
import { MotionProvider } from "@/components/site/motion-provider";
import { IntroCurtain } from "@/components/site/intro-curtain";
import { CursorRing } from "@/components/site/cursor-ring";
import { ScrollProgress } from "@/components/site/scroll-progress";
import { SiteHeader } from "@/components/site/site-header";
import { MobileTabs } from "@/components/site/mobile-tabs";
import { SiteFooter } from "@/components/site/site-footer";
import { CartDrawerHost } from "@/components/site/cart-drawer-host";
import { CartBar } from "@/components/site/cart-bar";
import { ProductSheetHost } from "@/components/site/product-sheet-host";
import { FunnelVisit } from "@/components/site/funnel-visit";
import { InstallPrompt } from "@/components/site/install-prompt";
import { ToastHost } from "@/components/site/toast-host";


export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [cookieStore, headerList, menu, shop, sale] = await Promise.all([
    cookies(),
    headers(),
    getMenu(),
    getShop(locale),
    readOrderSettingsHot()
      .then((settings) => pricingRules(settings))
      .then((rules) => rules.productPercents),
  ]);

  const introSeen = cookieStore.get("sf_intro_seen")?.value === "1";

  // In installed application from web in Mobile the cookie still sf_intro_seen until we close the session so we use headers to prevent this problem to see the intro after session end
  const pwaLaunch = headerList.get(PWA_LAUNCH_HEADER) === "1";

  return (
    // ClockProvider => To share a server time per components
    <ClockProvider now={requestTime()}>
      {/* MotionProvider this is for animation and transitions */}
      <MotionProvider>
        <MenuProvider products={menu.products} sale={sale}>
          <div className="relative min-h-screen w-full overflow-x-clip bg-cream">
            {(!introSeen) && <IntroCurtain />}

            <CursorRing />
            <ScrollProgress />
            <SiteHeader />

            {/* Clears the fixed header: 70px on phones, 96px from the pill nav up. */}
            <main className="relative z-1 pt-[70px] dt:pt-24">{children}</main>

            <SiteFooter shop={shop} />
            <MobileTabs />

            <CartBar />
            <CartDrawerHost />
            <ProductSheetHost />
            <FunnelVisit />

            <InstallPrompt />
            <ToastHost />
          </div>
        </MenuProvider>
      </MotionProvider>
    </ClockProvider>
  );
}
