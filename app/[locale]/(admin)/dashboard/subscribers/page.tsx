import { setRequestLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth/session";
import { isAllowed } from "@/lib/auth/permissions";
import { mailConfigured } from "@/lib/mail";
import { getSubscribersPage, type SubscriberFilters } from "@/lib/data/subscribers";
import { SubscribersView } from "@/components/admin/subscribers/subscribers-view";

function readFilters(query: Record<string, string | string[] | undefined>): SubscriberFilters {
  const text = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value.trim().slice(0, 80) : "";
  };
  const status = text("status");
  const page = text("page");
  return {
    q: text("q"),
    status: status === "active" || status === "unsubscribed" ? status : "all",
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
  };
}

export default async function SubscribersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePermission("subscribers", "read");
  const filters = readFilters(await searchParams);
  return (
    <SubscribersView
      filters={filters}
      data={await getSubscribersPage(filters)}
      mailReady={mailConfigured()}
      can={{
        write: isAllowed(user, "subscribers", "write"),
        edit: isAllowed(user, "subscribers", "edit"),
        remove: isAllowed(user, "subscribers", "delete"),
      }}
    />
  );
}
