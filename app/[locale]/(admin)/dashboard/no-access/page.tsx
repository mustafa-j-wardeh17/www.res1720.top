import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session";
import { LockIcon } from "@/components/ui/icons";

/** Where `requirePermission` sends people who may not open a page. */
export default async function NoAccessPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireUser();
  const t = await getTranslations("admin.noAccess");

  return (
    <div className="grid justify-items-center rounded-3xl border-4 border-dashed border-ox bg-cream2 px-5 py-[clamp(40px,7vw,80px)] text-center">
      <span className="grid size-[74px] place-items-center rounded-full border-4 border-ox bg-yolk text-ox sh-4">
        <LockIcon className="size-8" />
      </span>
      <h1 className="display mt-6 text-[clamp(34px,4.2vw,52px)] leading-none text-ox">
        {t("t")}
      </h1>
      <p className="mt-3 max-w-[440px] text-[15px] leading-relaxed font-semibold text-body">
        {t("sub")}
      </p>
      <Link
        href="/dashboard"
        className="btn btn-sm mt-6 bg-red text-white sh-5 btn-lift"
      >
        {t("back")}
      </Link>
    </div>
  );
}
