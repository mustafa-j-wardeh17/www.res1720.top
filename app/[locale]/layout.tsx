import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/seo";


export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.home" });

  return {
    // Every relative URL below — and in every page's `alternates` — is resolved
    // against this. Without it, Next refuses to build a relative canonical.
    metadataBase: SITE_URL,
    title: { default: t("title"), template: "%s" },
    description: t("description"),
    applicationName: "SMASHFIRE",

    icons: {
      icon: [
        // Sized so browsers that can read the SVG prefer it over the .ico.
        { url: "/favicon.ico", sizes: "32x32" },
        { url: "/favicon/icon.svg", type: "image/svg+xml", sizes: "any" },
        { url: "/favicon/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      ],
      apple: [
        { url: "/favicon/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
    manifest: "/manifest.webmanifest",

    // appleWebApp=> set the behaviour of the web application when it is launched from the home screen on an iOS device.
    appleWebApp: {
      capable: true,
      title: "SMASHFIRE",
      statusBarStyle: "default",
    },

    // formatDetection => it will prevent IOS broswer from automatically convert the numbers into clicable blue links that will destroy the design
    formatDetection: { telephone: false },

    // robots => to tell search engine to index and follow the pages of the site and also to tell googlebot to index and follow the pages of the site and also to let google use a full-size photo in results
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

// control the viewport settings for the site in smart phones to add a theme color to prevent auto white flash
export const viewport = {
  themeColor: "#4C0016",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale); // this will set the locale for using the translations next in component without any problem

  return (
    <div className="min-h-screen bg-cream font-body text-ink antialiased">
      <NextIntlClientProvider>{children}</NextIntlClientProvider>
    </div>
  );
}
