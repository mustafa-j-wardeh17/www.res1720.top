import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Marquee } from "@/components/site/marquee";
import { CheckIcon } from "@/components/ui/icons";
import { ToastHost } from "@/components/site/toast-host";
import { AdminLangToggle } from "@/components/admin/admin-lang-toggle";
import { AdminRoutePath } from "@/components/admin/route-path";

/**
 * Staff sign-in is not a landing page. `robots.txt` already tells crawlers not
 * to fetch it; this is the half that works on the ones that fetch it anyway.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Split-screen auth frame: a dark brand panel on one side, the active form on
 * the other. Below 860px the two stack, brand panel first.
 */
export default async function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("admin.auth");
  const brand = await getTranslations();
  const perks = t.raw("perks") as string[];

  return (
    <div className="grid min-h-screen bg-cream [grid-template-columns:repeat(auto-fit,minmax(min(430px,100%),1fr))]">
      {/* ── Brand panel ─────────────────────────────────────────────────── */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-ox p-[clamp(28px,3.4vw,48px)]">
        <div
          aria-hidden
          className="stripes-red-sm absolute -inset-[20%] opacity-[0.13]"
        />
        <div
          aria-hidden
          className="absolute -top-[90px] size-[320px] rounded-full bg-red opacity-35 -end-[90px]"
        />

        <div className="relative flex items-center gap-3">
          <span className="display grid size-[46px] place-items-center rounded-full border-4 border-cream bg-yolk pt-[5px] text-[26px] leading-none text-ox">
            S
          </span>
          <span className="grid">
            <span className="display pt-1 text-[26px] leading-none text-cream">
              {brand("brand")}
            </span>
            <span className="text-[10.5px] font-extrabold tracking-[0.28em] text-yolk">
              {t("console")}
            </span>
          </span>
        </div>

        <div className="relative py-[clamp(26px,3vw,44px)]">
          <h1 className="display ink-cream-fluid cast-cream-8 text-[clamp(52px,7vw,104px)] leading-[0.84] text-red">
            {t("bigT")}
          </h1>
          <p className="mt-[22px] max-w-[420px] text-[clamp(15px,1.4vw,18px)] leading-relaxed font-semibold text-pretty text-cream opacity-85">
            {t("bigSub")}
          </p>
          <ul className="mt-7 grid justify-items-start gap-3">
            {perks.map((perk) => (
              <li key={perk} className="flex items-center gap-3">
                <span className="grid size-[26px] flex-none place-items-center rounded-full bg-yolk text-ox">
                  <CheckIcon className="size-3.5" />
                </span>
                <span className="text-[14.5px] font-bold text-cream">
                  {perk}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative overflow-hidden border-t-[3px] border-dashed border-cream/30 pt-[18px]">
          <Marquee
            items={t.raw("marquee") as string[]}
            speed={0.8}
            className="py-0"
            trackClassName="text-[26px] text-yolk/55 [animation-duration:110s]"
          />
        </div>
      </div>

      {/* ── Form column ─────────────────────────────────────────────────── */}
      <div className="relative flex flex-col p-[clamp(20px,2.6vw,34px)]">
        <AdminLangToggle />

        <div className="grid flex-1 place-items-center py-[clamp(18px,3vw,40px)]">
          <div className="w-[min(440px,100%)]">{children}</div>
        </div>

        <div className="flex flex-wrap justify-between gap-2.5 text-[11.5px] font-bold tracking-[0.16em] text-mut">
          <span>{t("foot")}</span>
          <AdminRoutePath />
        </div>
      </div>

      <ToastHost variant="admin" />
    </div>
  );
}
