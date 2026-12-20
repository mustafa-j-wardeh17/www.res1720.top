"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Kicker } from "@/components/site/primitives";


export function ErrorScreen({
  error,
  retry,
  console: inConsole = false,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  console?: boolean;
}) {
  const t = useTranslations("error");
  const tAdmin = useTranslations("admin.noAccess");

  // The server logs the real cause under this digest; the browser only ever
  // gets the digest, never the message.
  useEffect(() => {
    console.error(error);
  }, [error]);

  if (inConsole) {
    return (
      <div
        role="alert"
        className="grid justify-items-center rounded-3xl border-4 border-dashed border-ox bg-cream2 px-5 py-[clamp(40px,7vw,80px)] text-center"
      >
        <h1 className="display text-[clamp(34px,4.2vw,52px)] leading-none text-ox">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-[440px] text-[15px] leading-relaxed font-semibold text-body">
          {t("lede")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={retry}
            className="btn btn-sm bg-red text-white sh-5 btn-lift"
          >
            {t("retry")}
          </button>
          <Link
            href="/dashboard"
            className="btn btn-sm bg-white text-ox sh-5 btn-lift"
          >
            {tAdmin("back")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <section
      role="alert"
      className="shell flex min-h-[calc(100svh-70px)] flex-col items-center justify-center gap-[clamp(16px,2.2vw,26px)] pt-[clamp(28px,4.4vw,56px)] pb-[calc(var(--tabbar-h)+clamp(28px,4.4vw,56px))] text-center dt:min-h-[calc(100svh-96px)]"
    >
      <Kicker tone="red">{t("k")}</Kicker>
      <h1 className="display ink-fluid-lg cast-fluid text-[clamp(40px,5.4vw,74px)] leading-[0.86] text-pretty text-red">
        {t("title")}
      </h1>
      <p className="mx-auto max-w-[52ch] text-[clamp(14px,1.35vw,18px)] leading-[1.6] font-medium text-pretty text-body2">
        {t("lede")}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3.5">
        <button
          type="button"
          onClick={retry}
          data-magnet="1"
          className="btn btn-xl bg-red text-white sh-6 btn-tilt-l hover:bg-ox hover:text-cream"
        >
          {t("retry")}
        </button>
        <Link
          href="/"
          className="btn btn-xl bg-cream2 text-ox sh-6 btn-tilt-r hover:bg-yolk"
        >
          {t("home")}
        </Link>
      </div>
    </section>
  );
}
