import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { isAllowed } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { getOrderPulse } from "@/lib/data/orders";
import { CurrentUserProvider } from "@/components/admin/current-user";
import { AdminShell } from "@/components/admin/admin-shell";
import { ClockProvider } from "@/components/clock";
import { requestTime } from "@/lib/clock";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.admin" });
  return {
    title: t("title"),
    description: t("description"),
    // The console is staff-only; keep it out of search results.
    robots: { index: false, follow: false },
  };
}

/**
 * The layout only supplies the name and the menu. It does not protect the pages
 * inside it: Next keeps a layout as it is while people move between pages, so
 * each page starts with a guard of its own.
 */
export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser();
  const pulse = isAllowed(user, "orders", "read")
    ? await getOrderPulse(user.branches)
    : null;
  return (
    <CurrentUserProvider user={user}>
      <ClockProvider now={requestTime()}>
        <AdminShell pulse={pulse}>{children}</AdminShell>
      </ClockProvider>
    </CurrentUserProvider>
  );
}
