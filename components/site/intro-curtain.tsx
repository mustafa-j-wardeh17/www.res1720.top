"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { setStyleVars } from "@/lib/hooks/use-style-vars";
import { PWA_LAUNCH_PARAM } from "@/lib/pwa";
import { Marquee } from "@/components/site/marquee";
import { useScrollLock } from "@/components/site/motion-provider";

// About three seconds from first paint to the page: long enough to build the
// burger, short enough that nobody waits on it.
const STEP_MS = 280;
const TOTAL_STEPS = 7;

/**
 * The build-a-burger loading curtain.
 *
 * Whether it renders at all is decided on the server from the `sf_intro_seen`
 * cookie (see the site layout), so returning visitors never get a flash of it.
 * On completion the curtain sets that cookie without an expiry, which means it
 * clears when the browser closes — exactly what the privacy policy promises.
 *
 * An installed app never closes a browser, so there the cookie is re-armed by
 * the launch marker on the manifest's `start_url` instead. See lib/pwa.ts.
 */
export function IntroCurtain() {
  const t = useTranslations();
  const steps = t.raw("intro.steps") as string[];
  const marquee = t.raw("intro.marquee") as string[];
  const brand = t("brand");

  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const finish = useCallback(async () => {
    if (rootRef.current) {
      document.cookie = "sf_intro_seen=1; path=/; SameSite=Lax";

      // Spend the launch marker the installed app arrived with, so that a
      // reload — which is not a launch — does not replay the whole curtain.
      // The next real launch navigates to `start_url` and brings a fresh one.
      const url = new URL(window.location.href);
      if (url.searchParams.has(PWA_LAUNCH_PARAM)) {
        url.searchParams.delete(PWA_LAUNCH_PARAM);
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      if (!reduced) {
        // A CSS transition (`.curtain-lift`, app/globals.css): no animation
        // library on the page's first seconds. The timer is the safety net
        // for a tab that is hidden, where transitions never end.
        const root = rootRef.current;
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 1000);
          root.addEventListener(
            "transitionend",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
          root.classList.add("curtain-lift");
        });
      }
    }
    setDone(true);
  }, []);

  const skip = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    void finish();
  }, [finish]);

  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      index += 1;
      setStep(Math.min(index, TOTAL_STEPS - 1));
      setStyleVars(meterRef.current, {
        "--sf-pct": `${Math.min(100, Math.round((index / TOTAL_STEPS) * 100))}%`,
      });
      if (index >= TOTAL_STEPS) {
        clearInterval(interval);
        const timer = setTimeout(() => void finish(), 380);
        timers.current.push(timer);
      }
    }, STEP_MS);

    // Escape is the keyboard equivalent of the SKIP button.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);

    const snapshot = timers.current;
    return () => {
      clearInterval(interval);
      snapshot.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
    };
  }, [finish, skip]);

  // Hold the page still while the curtain is up, smooth scrolling included.
  // Before the page runs, CSS does it (`html:has([data-intro])`, globals.css).
  useScrollLock(!done);

  if (done) return null;

  /** Each layer of the burger drops in as its step is reached. */
  const layer = (index: number) => step >= index;

  return (
    <div
      ref={rootRef}
      // Marks the page as "still behind the curtain" for anything that has to
      // hold until the visitor can actually see it — the hero holds its
      // entrance on this (see app/globals.css). It has to be an attribute on
      // the element rather than a class on <body>, because it is the presence
      // of this node that is the real signal, and it disappears with it.
      data-intro=""
      role="status"
      aria-live="polite"
      aria-label={steps[step]}
      className="fixed inset-0 z-[9999] grid place-items-center overflow-hidden bg-ox"
    >
      <div className="stripes-red pointer-events-none absolute -inset-[10%] opacity-[0.14]" />

      <Marquee
        items={marquee}
        speed={1.2}
        className="absolute inset-x-0 top-0 border-b-[3px] border-red py-[14px] opacity-[0.22]"
        trackClassName="text-[44px] text-yolk [animation-duration:75s]"
      />

      <div className="relative grid justify-items-center gap-[26px] px-6 py-10">
        {/* ── The stack ─────────────────────────────────────────────────── */}
        <div className="relative h-[290px] w-[min(330px,78vw)]">
          <div className="absolute bottom-[-6px] left-1/2 h-[34px] w-[112%] -translate-x-1/2 rounded-[50%] bg-black/40 blur-[10px]" />

          {layer(0) && (
            <div className="animate-[drop_0.5s_cubic-bezier(0.2,1.4,0.4,1)_both] absolute bottom-0 left-1/2 z-[1] h-[52px] w-[92%] -translate-x-1/2 rounded-t-[16px] rounded-b-[90px] border-[5px] border-ox bg-[#E8A552]" />
          )}
          {layer(1) && (
            <div className="animate-[drop_0.5s_cubic-bezier(0.2,1.4,0.4,1)_both] absolute bottom-[46px] left-1/2 z-[2] h-[38px] w-[88%] -translate-x-1/2 rounded-[14px] border-[5px] border-ox bg-[#5C3320]" />
          )}
          {layer(2) && (
            <div className="animate-[drop_0.5s_cubic-bezier(0.2,1.4,0.4,1)_both] absolute bottom-[78px] left-1/2 z-[3] h-[26px] w-[94%] -translate-x-1/2 rounded-[8px] border-[5px] border-ox bg-amber" />
          )}
          {layer(3) && (
            <div className="animate-[drop_0.5s_cubic-bezier(0.2,1.4,0.4,1)_both] absolute bottom-[100px] left-1/2 z-[4] h-[24px] w-full -translate-x-1/2 rounded-full border-[5px] border-ox bg-[#6FBF3A]" />
          )}
          {layer(4) && (
            <div className="animate-[drop_0.5s_cubic-bezier(0.2,1.4,0.4,1)_both] absolute bottom-[120px] left-1/2 z-[5] h-[22px] w-[84%] -translate-x-1/2 rounded-full border-[5px] border-ox bg-red" />
          )}
          {layer(5) && (
            <div className="bun-seeds animate-[drop_0.55s_cubic-bezier(0.2,1.4,0.4,1)_both] absolute bottom-[136px] left-1/2 z-[6] h-[104px] w-[92%] -translate-x-1/2 rounded-t-[120px] rounded-b-[22px] border-[5px] border-ox bg-[#F0B25E]" />
          )}
        </div>

        {/* ── Brand, status line, meter, skip ───────────────────────────── */}
        <div className="grid w-[min(420px,84vw)] justify-items-center gap-4">
          <div className="display text-[clamp(38px,9vw,66px)] leading-[0.9] tracking-[0.02em] text-cream">
            {brand}
          </div>
          <div className="animate-[blink_1.1s_ease-in-out_infinite] min-h-[22px] text-center text-[15px] font-bold tracking-[0.22em] text-yolk">
            {steps[step]}
          </div>
          <div className="h-4 w-full overflow-hidden rounded-full border-4 border-cream bg-black/30">
            <div ref={meterRef} className="meter-fill" />
          </div>
          <button
            type="button"
            onClick={skip}
            className="rounded-full border-2 border-cream/40 px-[14px] py-2 text-[12px] font-extrabold tracking-[0.24em] text-cream opacity-70 transition-opacity hover:opacity-100"
          >
            {t("common.skip")}
          </button>
        </div>
      </div>
    </div>
  );
}
