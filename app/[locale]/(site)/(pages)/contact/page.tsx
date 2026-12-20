import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getPageContent } from "@/lib/data/pages";
import { getShop } from "@/lib/data/shop";
import { pageMetadata } from "@/lib/seo";
import { Reveal } from "@/components/site/primitives";
import { ContactLede } from "@/components/site/contact/lede";
import { Channels } from "@/components/site/contact/channels";
import { ContactForm } from "@/components/site/contact/contact-form";
import { ResponseTimes } from "@/components/site/contact/response-times";
import { SocialLinks } from "@/components/site/contact/social-links";
import { Branches } from "@/components/site/branches";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, path: "/contact", page: "contact" });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [content, { whatsapp }] = await Promise.all([
    getPageContent("contact", locale),
    getShop(locale),
  ]);
  const { lede, channels, form, responseTimes, social, locations } = content;

  return (
    <>
      {lede && <ContactLede lede={lede} />}
      {channels && <Channels channels={channels} />}

      {/* ── Form + the two side cards ───────────────────────────────────── */}
      {(form || responseTimes || social) && (
        <section className="sec-t-md sec-b">
          <div className="shell grid items-start gap-[clamp(20px,2.6vw,32px)] [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
            {form && (
              <Reveal>
                <ContactForm content={form} whatsapp={whatsapp} />
              </Reveal>
            )}

            {/* Stacked beside the form; side by side once the form is hidden. */}
            {(responseTimes || social) && (
              <div
                className={
                  form
                    ? "grid gap-[clamp(16px,2vw,22px)] dt:sticky dt:top-28"
                    : "contents"
                }
              >
                {responseTimes && (
                  <ResponseTimes responseTimes={responseTimes} />
                )}
                {social && <SocialLinks social={social} />}
              </div>
            )}
          </div>
        </section>
      )}

      {locations && <Branches fallback={locations} />}
    </>
  );
}
