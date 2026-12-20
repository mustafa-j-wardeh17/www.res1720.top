"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Kicker } from "@/components/site/primitives";
import { BackIcon } from "@/components/ui/icons";

/**
 * The storefront 404.
 */
const historyStore = {
  // Length only changes by navigating, which unmounts this page anyway.
  subscribe: () => () => {},
  getSnapshot: () => window.history.length > 1,
  getServerSnapshot: () => false,
};

/** The pages worth offering once Home and Menu have already been offered. */
const MORE_LINKS = [
  { href: "/about", key: "about" },
  { href: "/faq", key: "faq" },
  { href: "/contact", key: "contact" },
] as const;

export default function NotFound() {
  const t = useTranslations("notFound");
  const tNav = useTranslations("nav");
  const router = useRouter();

  const canGoBack = useSyncExternalStore(
    historyStore.subscribe,
    historyStore.getSnapshot,
    historyStore.getServerSnapshot,
  );

  return (
    <section className="relative overflow-x-clip">
      <div
        aria-hidden
        className="pointer-events-none absolute top-[4%] -left-[10%] size-[46vw] max-h-[560px] max-w-[560px] rounded-full bg-yolk opacity-45 blur-[2px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-[12%] bottom-[8%] size-[34vw] max-h-[420px] max-w-[420px] rounded-full bg-amber opacity-30"
      />

      <div className="shell relative flex min-h-[calc(100svh-70px)] flex-col items-center justify-center gap-[clamp(16px,2.2vw,26px)] pt-[clamp(28px,4.4vw,56px)] pb-[calc(var(--tabbar-h)+clamp(28px,4.4vw,56px))] text-center dt:min-h-[calc(100svh-96px)]">
        <div className="flex items-center justify-center gap-[clamp(4px,1vw,10px)]">
          <div className="hero-in [animation-delay:0.06s]">
            <span className="display ink-hero cast-hero block -rotate-3 text-[clamp(84px,16.5vw,180px)] leading-[0.8] text-red">
              {t("four")}
            </span>
          </div>

          <div className="animate-drop w-[clamp(112px,21vw,225px)] shrink-0 [animation-delay:0.16s]">
            <Image
              src="/burgerH.webp"
              alt={t("alt")}
              width={1080}
              height={856}
              preload
              sizes="(max-width: 660px) 21vw, 225px"
              className="animate-bob h-auto w-full [filter:drop-shadow(8px_12px_0_rgb(76_0_22_/_0.13))]"
            />
          </div>

          <div className="hero-in [animation-delay:0.28s]">
            <span className="display ink-hero cast-hero block rotate-3 text-[clamp(84px,16.5vw,180px)] leading-[0.8] text-red">
              {t("four")}
            </span>
          </div>
        </div>

        <h1 className="display ink-fluid-lg cast-fluid hero-in text-[clamp(40px,5.4vw,74px)] leading-[0.86] [animation-delay:0.38s]">
          <span className="block text-red">{t("t1")}</span>
          <span className="block text-yolk">{t("t2")}</span>
        </h1>

        <p className="hero-in mx-auto max-w-[52ch] text-[clamp(14px,1.35vw,18px)] leading-[1.6] font-medium text-pretty text-body2 [animation-delay:0.46s]">
          {t("lede")}
        </p>

        <div className="hero-in flex flex-wrap items-center justify-center gap-3.5 [animation-delay:0.58s]">
          <Link
            href="/"
            data-magnet="1"
            className="btn btn-xl bg-red text-white sh-6 btn-tilt-l hover:bg-ox hover:text-cream"
          >
            {t("home")}
          </Link>
          <Link
            href="/menu"
            className="btn btn-xl bg-cream2 text-ox sh-6 btn-tilt-r hover:bg-yolk"
          >
            {t("menu")}
          </Link>

          {canGoBack && (
            <button
              type="button"
              onClick={() => router.back()}
              className="btn btn-xl btn-tilt-r flex items-center gap-2 bg-cream2 text-ox sh-6 hover:bg-yolk"
            >
              <BackIcon className="size-6 rtl:-scale-x-100" />
              {t("back")}
            </button>
          )}
        </div>

      </div>
    </section>
  );
}
