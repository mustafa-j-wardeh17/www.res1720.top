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
import { CartDrawer } from "@/components/site/cart-drawer";
import { InstallPrompt } from "@/components/site/install-prompt";
import { ToastHost } from "@/components/site/toast-host";

/**
 * Storefront shell — everything that persists across the seven customer pages.
 *
 * The intro curtain is decided here, on the server, from a session cookie: that
 * is what stops returning visitors seeing a frame of it before hydration could
 * remove it.
 */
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
    // Today's product discounts, so every price on the site is the one the
    // checkout charges.
    readOrderSettingsHot()
      .then((settings) => pricingRules(settings))
      .then((rules) => rules.productPercents),
  ]);

  const introSeen = cookieStore.get("sf_intro_seen")?.value === "1";

  // An installed app is *launched*, not visited, and nothing about launching it
  // ends a browser session — so its `sf_intro_seen` cookie survives every
  // launch and the curtain would play exactly once, ever. The manifest's
  // `start_url` carries a marker that only appears on a real launch, which
  // re-arms the curtain here. See lib/pwa.ts.
  const pwaLaunch = headerList.get(PWA_LAUNCH_HEADER) === "1";

  return (
    <ClockProvider now={requestTime()}>
      <MotionProvider>
        <MenuProvider products={menu.products} sale={sale}>
          <div className="relative min-h-screen w-full overflow-x-clip bg-cream">
            {(pwaLaunch || !introSeen) && <IntroCurtain />}

            <CursorRing />
            <ScrollProgress />
            <SiteHeader />

            {/* Clears the fixed header: 70px on phones, 96px from the pill nav up. */}
            <main className="relative z-[1] pt-[70px] dt:pt-24">{children}</main>

            {/* The runway that clears the floating tab bar is the footer's own
                bottom padding (`--tabbar-h`), not a spacer element after it: a
                spacer sits in the page background, which left a band of cream
                below the dark footer on every phone. */}
            <SiteFooter shop={shop} />
            <MobileTabs />

            <CartDrawer />
            {/* Waits for the curtain above to lift before it asks anything — see
                the component. Renders nothing at all off a phone. */}
            <InstallPrompt />
            <ToastHost />
          </div>
        </MenuProvider>
      </MotionProvider>
    </ClockProvider>
  );
}
