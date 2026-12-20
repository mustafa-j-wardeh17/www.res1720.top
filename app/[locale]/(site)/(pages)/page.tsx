import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getPageContent } from "@/lib/data/pages";
import { pageMetadata, restaurantJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/site/json-ld";
import { Marquee } from "@/components/site/marquee";
import { Reveal } from "@/components/site/primitives";
import { Hero } from "@/components/site/home/hero";
import { Loyalty } from "@/components/site/home/loyalty";
import { BadgeShelves } from "@/components/site/home/badge-shelves";
import { CraftSection } from "@/components/site/home/craft";
import { Coverage } from "@/components/site/home/coverage";
import { GalleryRail } from "@/components/site/home/gallery-rail";
import { Reviews } from "@/components/site/home/reviews";
import { NewsletterForm } from "@/components/site/home/newsletter";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, path: "", page: "home" });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const home = await getPageContent("home", locale);

  return (
    <>
      {/* The business itself, as data. Only the home page carries it — one
          canonical description of the shop is what search engines want, and
          repeating it per page invites them to pick a different one. */}
      <JsonLd data={await restaurantJsonLd(locale, home)} />

      {home.hero && <Hero hero={home.hero} wave={Boolean(home.marquee)} />}

      {/* ── Ticker band ─────────────────────────────────────────────────── */}
      {home.marquee && (
        <section className="band overflow-hidden bg-ox pb-1">
          <Marquee
            items={home.marquee.items}
            trackClassName="text-[clamp(30px,4.4vw,60px)] text-yolk"
          />
        </section>
      )}

      {home.loyalty && <Loyalty loyalty={home.loyalty} />}
      {/* A section for every badge marked for the home page, written on the
          badge form in Products rather than here. */}
      <BadgeShelves />
      {home.craft && <CraftSection craft={home.craft} />}
      {home.coverage && <Coverage coverage={home.coverage} />}
      {home.gallery && <GalleryRail gallery={home.gallery} />}
      {home.reviews && <Reviews reviews={home.reviews} />}

      {/* ── Newsletter ──────────────────────────────────────────────────── */}
      {home.newsletter && (
        <section className="sec">
          <div className="shell">
            <Reveal className="shell-tight grid items-center gap-[22px] rounded-[36px] border-[5px] border-ox bg-red p-[clamp(28px,4vw,56px)] sh-12 [grid-template-columns:repeat(auto-fit,minmax(270px,1fr))]">
              <div>
                <h2 className="display ink-3 cast-5 mb-2.5 text-[clamp(34px,4.6vw,66px)] leading-[0.92] text-yolk">
                  {home.newsletter.title}
                </h2>
                <p className="text-[clamp(15px,1.4vw,18px)] font-semibold whitespace-pre-line text-white empty:hidden">
                  {home.newsletter.subtitle}
                </p>
              </div>
              <NewsletterForm newsletter={home.newsletter} />
            </Reveal>
          </div>
        </section>
      )}
    </>
  );
}
