import { setRequestLocale } from "next-intl/server";
import { requireOwner } from "@/lib/auth/session";
import { branchNames } from "@/lib/data/branches";
import { StaffForm } from "@/components/admin/users/staff-form";

export default async function CreateStaffPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireOwner();
  return <StaffForm branches={await branchNames()} />;
}
