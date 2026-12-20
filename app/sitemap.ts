import type { MetadataRoute } from "next";
import { locales, routing } from "@/i18n/routing";
import { SITE_PATHS, SITE_URL, localePath, type SitePath } from "@/lib/seo";


// priority(importance) and change frequency in SEO for each path in the sitemap
const WEIGHT: Record<SitePath, { priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }> = {
  "": { priority: 1, changeFrequency: "weekly" },
  "/menu": { priority: 0.9, changeFrequency: "weekly" },
  "/about": { priority: 0.7, changeFrequency: "monthly" },
  "/contact": { priority: 0.7, changeFrequency: "monthly" },
  "/faq": { priority: 0.6, changeFrequency: "monthly" },
  "/terms": { priority: 0.3, changeFrequency: "yearly" },
  "/privacy": { priority: 0.3, changeFrequency: "yearly" },
};

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const absolute = (locale: string, path: string) =>
    new URL(localePath(locale, path), SITE_URL).toString();

  return SITE_PATHS.flatMap((path) =>
    locales.map((locale) => ({
      url: absolute(locale, path),
      lastModified,
      ...WEIGHT[path],
      // alternates are used by search engines to understand the relationship between different language versions of the same page
      alternates: {
        languages: {
          ...Object.fromEntries(locales.map((l) => [l, absolute(l, path)])),
          "x-default": absolute(routing.defaultLocale, path),
        },
      },
    })),
  );
}
