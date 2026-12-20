import { setRequestLocale } from "next-intl/server";
import { getStaff } from "@/lib/data/users";
import { StaffTable } from "@/components/admin/users/staff-table";

export default async function StaffPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Owner only: `getStaff` checks.
  return <StaffTable staff={await getStaff()} />;
}
