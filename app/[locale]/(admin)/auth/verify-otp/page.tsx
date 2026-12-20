import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getChallenge } from "@/lib/auth/challenge";
import { ResetCodeForm, SignInCodeForm } from "@/components/admin/otp-form";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.admin" });
  return { title: t("title"), description: t("description"), robots: { index: false } };
}

/**
 * One screen, two codes. Which one depends on how this browser got here, and
 * that is kept on the server: opened directly, there is nothing to verify.
 */
export default async function VerifyOtpPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const challenge = await getChallenge();
  if (!challenge) return redirect({ href: "/auth/login", locale });
  if (challenge.kind === "passwordReset") {
    return <ResetCodeForm target={challenge.identifier ?? ""} />;
  }

  const { next } = await searchParams;
  return <SignInCodeForm next={typeof next === "string" ? next : undefined} />;
}
