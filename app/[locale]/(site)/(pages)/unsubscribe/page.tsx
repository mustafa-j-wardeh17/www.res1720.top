import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { subscriberFromLink } from "@/lib/mailing";
import { UnsubscribeButton } from "@/components/site/unsubscribe-button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "unsubscribe" });
  // A personal page: never in search results.
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** "a•••@gmail.com": enough to recognise, not enough to collect. */
const masked = (email: string) => {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}•••@${domain}`;
};

export default async function UnsubscribePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("unsubscribe");
  const query = await searchParams;
  const row = await subscriberFromLink(query.s, query.t);

  return (
    <section className="sec-t sec-b">
      <div className="shell">
        <div className="mx-auto grid max-w-[560px] justify-items-center gap-5 rounded-[32px] border-[5px] border-ox bg-cream2 p-[clamp(24px,4vw,44px)] text-center sh-10">
          <h1 className="display ink-3 cast-5 text-[clamp(34px,5vw,60px)] leading-[0.94] text-red">
            {t("title")}
          </h1>
          {!row ? (
            <p className="text-[16px] font-semibold text-body">{t("badLink")}</p>
          ) : row.status === "unsubscribed" ? (
            <p className="text-[16px] font-semibold text-body">{t("already", { email: masked(row.email) })}</p>
          ) : (
            <>
              <p className="text-[16px] font-semibold text-body">{t("ask", { email: masked(row.email) })}</p>
              <UnsubscribeButton id={String(row.id)} token={String(query.t)} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
