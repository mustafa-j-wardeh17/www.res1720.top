import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getStaffMember } from "@/lib/data/users";
import { branchNames } from "@/lib/data/branches";
import { StaffForm } from "@/components/admin/users/staff-form";

export default async function EditStaffPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  // Owner only: `getStaffMember` checks.
  const person = await getStaffMember(/^\d{1,9}$/.test(id) ? Number(id) : 0);
  if (!person) return redirect({ href: "/dashboard/users", locale });
  return <StaffForm existing={person} branches={await branchNames()} />;
}
