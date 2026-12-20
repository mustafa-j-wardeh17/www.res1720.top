"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber, formatOrderNo } from "@/lib/utils";
import { BellIcon } from "@/components/ui/icons";

const EVERY = 15_000;

/** A short two-note chime, made on the spot: no sound file to load. */
function chime() {
  try {
    const AudioContext = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    const audio = new AudioContext();
    [880, 1320].forEach((frequency, i) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency;
      tone.type = "sine";
      const start = audio.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.4);
    });
    window.setTimeout(() => void audio.close(), 1200);
  } catch {
    // No sound allowed until the page has been clicked once: the badge will do.
  }
}

/**
 * The bell: how many orders wait to be accepted. When a new one arrives it
 * chimes, says so, and refreshes the orders page if that is what is open.
 */
export function OrderBell({ initial }: { initial: { waiting: number; latest: number } }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const [waiting, setWaiting] = useState(initial.waiting);
  const latest = useRef(initial.latest);
  const seen = useRef(initial.waiting);

  useEffect(() => {
    const look = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/admin/orders/pulse", { cache: "no-store" });
        if (!response.ok) return;
        const pulse = (await response.json()) as { waiting: number; latest: number };
        const before = seen.current;
        seen.current = pulse.waiting;
        setWaiting(pulse.waiting);
        const fresh = pulse.latest > latest.current;
        // More waiting without a newer order: one handed over from another branch.
        const handedOver = !fresh && pulse.waiting > before;
        if (fresh || handedOver) {
          latest.current = Math.max(latest.current, pulse.latest);
          chime();
          pushToast(
            fresh
              ? t("orders.arrived", { n: formatOrderNo(pulse.latest, locale) })
              : t("orders.handedOver"),
          );
          if (pathname.startsWith("/dashboard/orders") || pathname === "/dashboard") router.refresh();
        }
      } catch {
        // Offline for a moment.
      }
    };
    const timer = window.setInterval(look, EVERY);
    document.addEventListener("visibilitychange", look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [locale, pathname, pushToast, router, t]);

  // The tab's title counts them too, for a console left in the background.
  useEffect(() => {
    const base = document.title.replace(/^\(\S+\)\s/, "");
    document.title = waiting > 0 ? `(${formatNumber(waiting, locale)}) ${base}` : base;
  }, [waiting, locale, pathname]);

  return (
    <Link
      href="/dashboard/orders?tab=new"
      aria-label={`${t("c.notifications")}: ${t("orders.waiting", { count: waiting, n: formatNumber(waiting, locale) })}`}
      className="relative grid size-10 flex-none place-items-center rounded-[13px] border-[3px] border-ox bg-cream text-ox transition-colors hover:bg-yolk"
    >
      <BellIcon className={cn(waiting > 0 && "origin-top animate-[wiggle_1s_ease-in-out_2]")} />
      {waiting > 0 && (
        <span className="absolute -top-[5px] grid h-[19px] min-w-[19px] place-items-center rounded-full border-[2.5px] border-cream2 bg-red px-1 text-[10px] font-extrabold text-white -end-[5px]">
          {formatNumber(waiting, locale)}
        </span>
      )}
    </Link>
  );
}
