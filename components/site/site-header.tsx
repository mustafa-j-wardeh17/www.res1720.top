"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { isRtl } from "@/i18n/routing";
import { setStyleVars } from "@/lib/hooks/use-style-vars";
import { cn } from "@/lib/utils";
import { activeNavKey, PRIMARY_NAV } from "./site-nav";
import { LangSwitch } from "./lang-switch";
import { CartButton } from "./cart-button";

/** The rotating brand badge shared by both header breakpoints. */
function BrandMark({ compact = false }: { compact?: boolean }) {
  const t = useTranslations();
  return (
    <Link
      href="/"
      data-magnet="1"
      aria-label={t("nav.goHome")}
      className={cn(
        "inline-flex items-center rounded-full border-ox bg-red transition-transform duration-200",
        compact
          ? "gap-[9px] border-[3px] py-[7px] pe-[15px] ps-2 sh-3 -rotate-2"
          : "gap-3 border-4 py-[9px] pe-5 ps-3 sh-5 -rotate-[2.5deg] hover:rotate-[1.5deg] hover:scale-[1.04]",
      )}
    >
      <span
        className={cn(
          "display grid place-items-center rounded-full border-ox bg-yolk text-ox",
          compact
            ? "size-[27px] border-2 pt-[3px] text-[17px]"
            : "size-[34px] border-[3px] pt-1 text-[22px] leading-none",
        )}
      >
        S
      </span>
      <span
        className={cn(
          "display whitespace-nowrap text-white",
          compact ? "pt-1 text-[20px]" : "pt-[5px] text-[26px] leading-none tracking-[0.03em]",
        )}
      >
        {t("brand")}
      </span>
    </Link>
  );
}

/**
 * Desktop pill navigation.
 *
 * The travelling pill is *measured* from the active link rather than assuming
 * equal-width tabs: Arabic labels are markedly wider than their English
 * counterparts, so a quarter-width assumption would sit visibly off-centre in
 * RTL. Geometry is pushed to CSS custom properties, never a style attribute.
 */
function PillNav() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const active = activeNavKey(pathname);
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  useEffect(() => {
    const place = () => {
      const nav = navRef.current;
      const item = active ? itemRefs.current[active] : null;
      if (!nav) return;

      if (!item) {
        setStyleVars(nav, { "--sf-pill-w": "0px" });
        return;
      }

      const navBox = nav.getBoundingClientRect();
      const itemBox = item.getBoundingClientRect();
      const start = isRtl(locale)
        ? navBox.right - itemBox.right
        : itemBox.left - navBox.left;

      setStyleVars(nav, {
        "--sf-pill-start": `${start}px`,
        "--sf-pill-w": `${itemBox.width}px`,
      });
    };

    // Wait for the webfont to settle before measuring, or the pill lands on the
    // fallback face's metrics and then jumps.
    place();
    const fonts = document.fonts;
    void fonts?.ready.then(place);

    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active, locale, pathname]);

  return (
    <nav
      ref={navRef}
      aria-label={t("primary")}
      className="pointer-events-auto relative flex items-center gap-1 rounded-full border-4 border-ox bg-cream2 p-[7px] sh-5"
    >
      <span aria-hidden className="nav-pill" />
      {PRIMARY_NAV.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          ref={(node) => {
            itemRefs.current[item.key] = node;
          }}
          data-magnet="1"
          aria-current={active === item.key ? "page" : undefined}
          className={cn(
            "relative z-[2] rounded-full px-5 pt-[11px] pb-2 text-[13px] font-extrabold tracking-[0.16em] whitespace-nowrap transition-colors duration-300",
            active === item.key
              ? "text-cream hover:text-cream"
              : "text-ox hover:text-red",
          )}
        >
          {t(item.key)}
        </Link>
      ))}
    </nav>
  );
}

export function SiteHeader() {
  return (
    <>
      {/* Desktop: floating brand, pill nav, language + cart.
          Both headers lay out inside `.shell`, so the brand mark starts on the
          same vertical line as every section heading below it instead of
          drifting toward the viewport edge on wide screens. */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-[900] hidden py-[18px] dt:block">
        <div className="shell flex items-center justify-between gap-5">
          <div className="pointer-events-auto">
            <BrandMark />
          </div>
          <PillNav />
          <div className="pointer-events-auto flex items-center gap-2.5">
            <LangSwitch />
            <CartButton />
          </div>
        </div>
      </header>

      {/* Mobile: brand + language only — everything else lives in the tab bar. */}
      <header className="fixed inset-x-0 top-0 z-[900] py-3 dt:hidden">
        <div className="shell flex items-center justify-between gap-2.5">
          <BrandMark compact />
          <LangSwitch compact />
        </div>
      </header>
    </>
  );
}
