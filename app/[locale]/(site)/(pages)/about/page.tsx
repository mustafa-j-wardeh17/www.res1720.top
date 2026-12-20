import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { getPageContent } from "@/lib/data/pages";
import { pageMetadata } from "@/lib/seo";
import { AboutLede } from "@/components/site/about/lede";
import { Story } from "@/components/site/about/story";
import { Stats } from "@/components/site/about/stats";
import { AboutCraft } from "@/components/site/about/craft";
import { Team } from "@/components/site/about/team";
import { Press } from "@/components/site/about/press";
import { Branches } from "@/components/site/branches";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, path: "/about", page: "about" });
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const about = await getPageContent("about", locale);

  return (
    <>
      {about.lede && <AboutLede lede={about.lede} />}
      {about.story && <Story story={about.story} />}
      {about.stats && <Stats stats={about.stats} />}
      {about.craft && <AboutCraft craft={about.craft} />}
      {about.team && <Team team={about.team} />}
      {about.locations && <Branches fallback={about.locations} />}
      {about.press && <Press press={about.press} />}
    </>
  );
}
