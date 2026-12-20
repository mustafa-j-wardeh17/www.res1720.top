import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { clockTime, dayRange, splitWeek } from "@/lib/hours";
import type { OpeningHours, Shop } from "@/lib/types";
import { localizeDigits } from "@/lib/utils";
import { waLink } from "@/lib/whatsapp";
import { PRIMARY_NAV } from "./site-nav";

/**
 * Site footer. A server component — it is pure content, so none of it needs to
 * ship as JavaScript.
 */
export async function SiteFooter({ shop }: { shop: Shop }) {
  const t = await getTranslations();
  const locale = await getLocale();

  const week = shop.hours && splitWeek(shop.hours);
  const time = (hours: OpeningHours) =>
    [hours.opensAt, hours.closesAt]
      .map((at) => clockTime(at, locale, t("footer.midnight")))
      .join(" – ");

  return (
    <footer className="relative overflow-hidden bg-ox pt-[clamp(44px,6vw,86px)] pb-[calc(clamp(30px,4vw,50px)+var(--tabbar-h))] text-cream">
      {/* The wordmark gets its own full-width row.
          It used to sit in the first grid column, where an 80px display face
          ran roughly twice the column's width and printed straight over the
          PAGES list beside it. Given the whole measure it can be bigger *and*
          legible, and the three link columns below divide evenly.

          It outlines in cream rather than ink: the header's badge is drawn on
          the cream page, where an ox border separates it from the ground —
          down here the ground *is* ox, and that same border would vanish. */}
      <div className="shell flex flex-wrap items-center justify-between gap-[clamp(20px,3vw,40px)]">
        <Link
          href="/"
          data-magnet="1"
          aria-label={t("nav.goHome")}
          className="inline-flex flex-none items-center gap-3.5 rounded-full border-4 border-cream bg-red py-[11px] pe-[clamp(20px,2.4vw,30px)] ps-3.5 sh-6 shc-yolk -rotate-[1.5deg] transition-transform duration-300 hover:rotate-[1.5deg] hover:scale-[1.04]"
        >
          <span className="display grid size-[clamp(40px,4vw,52px)] flex-none place-items-center rounded-full border-[3px] border-cream bg-yolk pt-1.5 text-[clamp(24px,2.6vw,32px)] leading-none text-ox">
            S
          </span>
          <span className="display pt-1.5 text-[clamp(28px,3.4vw,46px)] leading-none tracking-[0.03em] whitespace-nowrap text-white">
            {t("brand")}
          </span>
        </Link>

        {/* The one-line pitch. The structured data quotes it too. */}
        <p className="max-w-[440px] text-[clamp(14px,1.3vw,16px)] leading-[1.6] font-semibold whitespace-pre-line text-cream/85 empty:hidden">
          {shop.blurb}
        </p>
      </div>

      <div className="shell mt-[clamp(26px,3.4vw,44px)] grid gap-[clamp(26px,3vw,44px)] border-t-[3px] border-dashed border-cream/25 pt-[clamp(26px,3.4vw,44px)] [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <div>
          <div className="mb-3.5 text-[12px] font-extrabold tracking-[0.22em] text-yolk">
            {t("footer.pages")}
          </div>
          <div className="grid justify-items-start gap-[9px]">
            {PRIMARY_NAV.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className="text-[15px] font-bold text-cream transition-colors hover:text-yolk"
              >
                {t(`nav.${item.key}`)}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-3.5 text-[12px] font-extrabold tracking-[0.22em] text-yolk">
            {t("footer.visit")}
          </div>
          <p className="mb-2 text-[15px] leading-relaxed font-semibold">
            {shop.address}
          </p>
          {/* The main shop's hours: the first location on About. */}
          {shop.hours && week && (
            <p className="mb-1 text-[15px] font-bold text-yolk">
              {`${dayRange(week.open, locale)} · ${time(shop.hours)}`}
            </p>
          )}
          {week && week.closed.length > 0 && (
            <p className="text-[14px] font-semibold opacity-70">
              {t("footer.closed", {
                days: dayRange(week.closed, locale, "long"),
              })}
            </p>
          )}
        </div>

        <div>
          <div className="mb-3.5 text-[12px] font-extrabold tracking-[0.22em] text-yolk">
            {t("footer.talk")}
          </div>
          <a
            href={waLink(shop.whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 rounded-full border-4 border-cream bg-red px-[22px] pt-[13px] pb-2.5 text-[13px] font-extrabold tracking-[0.14em] text-white transition-colors hover:bg-yolk hover:text-ox"
          >
            {t("footer.wa")}
          </a>
          {/* The digits follow the page language, but Eastern Arabic ones carry
              the bidi class *Arabic Number*, which makes the spaces between the
              groups resolve right-to-left — `dir="ltr"` alone still printed the
              number backwards, as +٠٢٨٨ ٩٤٧ ٥٦ ٩٧٠. Overriding bidi pins every
              character to the order it is written in, which is the one thing a
              dialable number cannot be allowed to lose. */}
          <p
            dir="ltr"
            className="mt-3.5 w-fit text-[16px] font-bold tracking-[0.06em] text-cream [unicode-bidi:bidi-override]"
          >
            {localizeDigits(shop.phone, locale)}
          </p>
        </div>
      </div>

      <div className="shell mt-[clamp(30px,4vw,50px)] flex flex-wrap justify-between gap-3 border-t-[3px] border-dashed border-cream/30 pt-[22px] text-[12px] font-bold tracking-[0.16em] opacity-75">
        <span>
          © {localizeDigits(String(new Date().getFullYear()), locale)} {t("brand")} ·{" "}
          {t("footer.rights")}
        </span>
        <div className="flex items-center gap-3.5">
          <Link href="/faq" className="text-cream hover:text-yolk">
            {t("nav.faq")}
          </Link>
          <span className="opacity-40">·</span>
          <Link href="/terms" className="text-cream hover:text-yolk">
            {t("nav.terms")}
          </Link>
          <span className="size-[5px] rounded-full bg-yolk" />
          <Link href="/privacy" className="text-cream hover:text-yolk">
            {t("nav.privacy")}
          </Link>
        </div>
        <span className="empty:hidden">{shop.madeIn}</span>
      </div>
    </footer>
  );
}
