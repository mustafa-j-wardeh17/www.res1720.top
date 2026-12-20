"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useStyleVars } from "@/lib/hooks/use-style-vars";
import { cn, formatNumber } from "@/lib/utils";
import { useCart } from "@/lib/store/cart";
import {
  BagIcon,
  CartIcon,
  ChatIcon,
  HomeIcon,
  InfoIcon,
} from "@/components/ui/icons";
import { activeNavKey, MOBILE_TAB_INDEX, type NavKey } from "./site-nav";
import { useCartCount } from "./cart-button";

const TABS: {
  key: Exclude<NavKey, never>;
  href: string;
  Icon: typeof HomeIcon;
}[] = [
  { key: "home", href: "/", Icon: HomeIcon },
  { key: "shop", href: "/menu", Icon: BagIcon },
  { key: "about", href: "/about", Icon: InfoIcon },
  { key: "contact", href: "/contact", Icon: ChatIcon },
];

function Tab({
  href,
  label,
  active,
  Icon,
}: {
  href: string;
  label: string;
  active: boolean;
  Icon: typeof HomeIcon;
}) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className="tab">
      <Icon className={cn("size-[23px]", active && "fill-white/50")} />
      <span className="tab-label">{label}</span>
    </Link>
  );
}

/**
 * The five-slot bottom bar on phones.
 *
 * Four destinations and, docked in the middle slot, the order button. The disc
 * is out of flow so only *it* lifts — the caption underneath stays on the same
 * baseline as its four neighbours, which is what used to make the slot look
 * knocked out of alignment. Its geometry, the die-cut ring that separates its
 * outline from the bar's, and the safe-area padding all live in the MOBILE TAB
 * BAR block of app/globals.css.
 *
 * The sliding marker rides a `--sf-tab` column index (mirrored automatically in
 * RTL by app/globals.css) and collapses to nothing on routes with no tab —
 * FAQs and the legal pages.
 */
export function MobileTabs() {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const active = activeNavKey(pathname);
  const count = useCartCount();
  const setOpen = useCart((s) => s.setOpen);

  const markerRef = useStyleVars<HTMLDivElement>({
    "--sf-tab": active ? MOBILE_TAB_INDEX[active] : 0,
    "--sf-tab-on": active ? 1 : 0,
  });

  return (
    <nav aria-label={t("nav.tabs")} className="tabbar dt:hidden">
      <div className="tabbar-inner">
        <div aria-hidden className="tab-marker-track">
          <div ref={markerRef} className="tab-marker">
            <span className="h-1.5 w-[34px] rounded-full border-2 border-ox bg-red" />
          </div>
        </div>

        {TABS.slice(0, 2).map(({ key, href, Icon }) => (
          <Tab
            key={key}
            href={href}
            label={t(`nav.${key}`)}
            active={active === key}
            Icon={Icon}
          />
        ))}

        {/* Slot 3: the order sticker. */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          /* The disc is aria-hidden, so the count has to travel on the label —
             otherwise a screen reader hears "Open your order" whether the bag
             holds nothing or nine things. */
          aria-label={
            count > 0
              ? `${t("nav.openCart")} (${formatNumber(count, locale)})`
              : t("nav.openCart")
          }
          className="tab-cart"
        >
          {/* The gem is a separate element from the box that positions it, so
              the 45° turn that makes the rhombus stays off the icon and the
              count — both of those have to read upright. */}
          <span aria-hidden className="tab-cart-disc">
            <span className="tab-cart-gem" />
            {/* Only pulses once there is something in the bag. */}
            {count > 0 && <span className="tab-cart-ring" />}
            <CartIcon className="tab-cart-icon" />
            {count > 0 && (
              <span className="tab-cart-badge">
                {formatNumber(count, locale)}
              </span>
            )}
          </span>
          <span aria-hidden className="tab-cart-slot" />
          <span className="tab-label">{t("nav.cart")}</span>
        </button>

        {TABS.slice(2).map(({ key, href, Icon }) => (
          <Tab
            key={key}
            href={href}
            label={t(`nav.${key}`)}
            active={active === key}
            Icon={Icon}
          />
        ))}
      </div>
    </nav>
  );
}
