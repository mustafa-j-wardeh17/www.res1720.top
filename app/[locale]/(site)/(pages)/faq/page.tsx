import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getPageContent } from "@/lib/data/pages";
import { pageMetadata } from "@/lib/seo";
import { Kicker } from "@/components/site/primitives";
import { ContentLink } from "@/components/site/content-link";
import { FaqAccordion } from "@/components/site/faq/faq-accordion";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, path: "/faq", page: "faq" });
}

/** The first button is the bright one. */
const LINK_TONE = ["bg-yolk", "bg-cream2"];

export default async function FaqPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { hero, faqs, cta } = await getPageContent("faq", locale);

  return (
    <>
      {hero && (
        <section className="sec-t sec-b-md">
          <div className="shell">
            <div className="shell-prose text-center">
              <Kicker tone="amber" tilt="right">
                {hero.badge}
              </Kicker>
              <h1 className="display ink-fluid cast-8 mt-4 mb-2.5 text-[clamp(42px,7vw,110px)] leading-[0.88] text-cream2">
                {hero.title}
              </h1>
              <p className="mx-auto max-w-[560px] text-[clamp(15px,1.5vw,18px)] leading-relaxed font-semibold text-pretty whitespace-pre-line text-body empty:hidden">
                {hero.subtitle}
              </p>
            </div>
          </div>
        </section>
      )}

      {(faqs || cta) && (
        <section className="sec-b">
          <div className="shell">
            <div className="shell-prose grid gap-[clamp(18px,2.5vw,30px)]">
              {faqs && <FaqAccordion items={faqs.items} />}

              {cta && (
                <div className="grid justify-items-center gap-4 rounded-[30px] border-[5px] border-ox bg-red p-[clamp(24px,3.4vw,44px)] text-center sh-12">
                  <div className="display ink-3 cast-5 text-[clamp(30px,4.4vw,58px)] leading-[0.94] text-yolk">
                    {cta.title}
                  </div>
                  <p className="max-w-[440px] text-[clamp(14px,1.4vw,17px)] leading-relaxed font-semibold whitespace-pre-line text-white empty:hidden">
                    {cta.subtitle}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 empty:hidden">
                    {cta.links.map((link, i) => (
                      <ContentLink
                        key={i}
                        href={link.href}
                        className={`btn btn-md text-ox sh-5 btn-lift ${LINK_TONE[i] ?? LINK_TONE[1]}`}
                      >
                        {link.label}
                      </ContentLink>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
