"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { cn, formatNumber } from "@/lib/utils";
import { AddSquareIcon, ShareIosIcon } from "@/components/ui/icons";
import { useScrollLock } from "./motion-provider";

/**
 * The add-to-home-screen sheet.
 *
 * Asked once, on a phone, on the first visit, and never again — the flag is
 * written the moment the sheet is revealed rather than when it is answered, so
 * a visitor who ignores it is not asked a second time either.
 *
 * The two platforms need opposite things. Android hands us a real install event
 * and we drive it from our own button. iOS has no such API at all: Safari can
 * only be told where its own Share button is, so that variant is a diagram, not
 * a button, and it is shown only in Safari — Chrome and Firefox on iOS cannot
 * add to the home screen however many times someone taps.
 */

/** Namespaced to read as a pair with the `sf_intro_seen` cookie. */
const SEEN_KEY = "sf_a2hs_seen";

/** Breathing room between the intro curtain lifting and the sheet arriving. */
const SETTLE_MS = 900;

/** Kept in step with `.a2hs-sheet`'s transition in app/globals.css. */
const SLIDE_MS = 550;

type Variant = "android" | "ios";

/** Chrome's install event, still absent from the DOM lib typings. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Runs `cb` once the intro curtain is off the screen, plus a beat.
 *
 * A fixed delay was the obvious approach and the wrong one: the curtain runs
 * about 4.7s but the visitor can end it early with SKIP or Escape, and either
 * way this would be guessing at a number that lives in another component. The
 * curtain unmounts itself when it lifts, so its absence from the DOM is the
 * real signal — and on a return visit it is never mounted and this resolves on
 * the first check.
 */
function afterIntro(cb: () => void): () => void {
  const gone = () => !document.querySelector("[data-intro]");
  let timer: ReturnType<typeof setTimeout> | undefined;

  if (gone()) {
    timer = setTimeout(cb, SETTLE_MS);
    return () => clearTimeout(timer);
  }

  const observer = new MutationObserver(() => {
    if (!gone()) return;
    observer.disconnect();
    timer = setTimeout(cb, SETTLE_MS);
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    if (timer) clearTimeout(timer);
  };
}

export function InstallPrompt() {
  const t = useTranslations("a2hs");
  const tc = useTranslations("common");
  const locale = useLocale();

  const [variant, setVariant] = useState<Variant | null>(null);
  // Split from `variant` so the sheet gets one painted frame off-screen to
  // slide up from, instead of appearing already in place.
  const [open, setOpen] = useState(false);
  const deferred = useRef<InstallPromptEvent | null>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen = !!localStorage.getItem(SEEN_KEY);
    } catch {
      // Storage blocked (private mode). Fail open — one prompt is better than
      // an exception, and the visitor can still dismiss it.
    }
    if (seen) return;

    const nav = window.navigator;
    const ua = nav.userAgent || "";

    // An iPad on iPadOS 13+ reports itself as a Mac; the touch count is what
    // still gives it away.
    const isIos =
      /iphone|ipad|ipod/i.test(ua) ||
      (/macintosh/i.test(ua) && nav.maxTouchPoints > 1);
    const isAndroid = /android/i.test(ua);
    if (!isIos && !isAndroid) return;

    // Already installed, or launched from the home screen — nothing to offer.
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (nav as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;

    // Chrome will not fire `beforeinstallprompt` unless the page is controlled
    // by a service worker with a fetch handler, so public/sw.js — which does
    // nothing else whatsoever — has to be registered before there is any
    // Android install to offer. Registration is deliberately scoped to this
    // branch: a visitor on a desktop, already inside the installed app, or one
    // who has answered this once, never gets a worker they have no use for.
    if ("serviceWorker" in nav) {
      nav.serviceWorker.register("/sw.js").catch(() => {
        // Unsupported, blocked by policy, or insecure origin. The iOS variant
        // does not depend on it and Android simply never becomes installable.
      });
    }

    const markSeen = () => {
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // See above.
      }
    };

    let cancelIntro: (() => void) | undefined;
    const reveal = (next: Variant) => {
      cancelIntro = afterIntro(() => {
        markSeen();
        setVariant(next);
      });
    };

    // Chrome fires this only when the app is actually installable; it is also
    // our cue to suppress Chrome's own mini-infobar and drive the install from
    // the sheet instead.
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferred.current = event as InstallPromptEvent;
      reveal("android");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);

    // Safari on iOS only — Chrome, Firefox and Edge there cannot install.
    if (isIos && /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua)) {
      reveal("ios");
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      cancelIntro?.();
    };
  }, []);

  // Off-screen frame first, then slide.
  useEffect(() => {
    if (!variant) return;
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => setOpen(true)),
    );
    return () => cancelAnimationFrame(frame);
  }, [variant]);

  const dismiss = useCallback(() => {
    setOpen(false);
    setTimeout(() => setVariant(null), SLIDE_MS + 20);
  }, []);

  // Same overlay contract as the cart drawer: freeze the page, take Escape,
  // and put focus on the action rather than leaving it behind the scrim.
  useScrollLock(variant !== null);
  useEffect(() => {
    if (!variant) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    const focus = setTimeout(() => primaryRef.current?.focus(), SLIDE_MS);

    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(focus);
    };
  }, [variant, dismiss]);

  const install = async () => {
    const event = deferred.current;
    if (!event) {
      dismiss();
      return;
    }
    try {
      await event.prompt();
      await event.userChoice;
    } catch {
      // The gesture expired or Chrome already consumed the event. Either way
      // the sheet has said its piece.
    }
    deferred.current = null;
    dismiss();
  };

  if (!variant) return null;

  const steps = [
    { Icon: ShareIosIcon, label: t("stepShare") },
    { Icon: AddSquareIcon, label: t("stepAdd") },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="a2hs-title"
      aria-describedby="a2hs-sub"
      className={cn("fixed inset-0 z-[990]", open && "a2hs-open")}
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label={tc("close")}
        className="a2hs-scrim absolute inset-0 w-full cursor-default bg-ink/60 backdrop-blur-[3px]"
      />

      <div className="a2hs-sheet absolute inset-x-0 bottom-0 rounded-t-[30px] border-x-[6px] border-t-[6px] border-ox bg-cream2 px-5 pt-3 pb-[calc(22px+env(safe-area-inset-bottom,0px))] shadow-[0_-14px_40px_rgb(0_0_0_/_0.32)]">
        <span
          aria-hidden
          className="mx-auto mb-4 block h-1.5 w-11 rounded-full bg-ox/25"
        />

        <div className="flex items-center gap-3.5">
          <span className="grid size-[62px] flex-none place-items-center overflow-hidden rounded-[18px] border-4 border-ox bg-cream sh-4">
            <Image
              src="/favicon/icon-192.png"
              alt={t("iconAlt")}
              width={62}
              height={62}
              className="size-full object-cover"
            />
          </span>
          <div className="min-w-0">
            <h2
              id="a2hs-title"
              className="display text-[23px] leading-[1.06] text-ox"
            >
              {t("title")}
            </h2>
            <p
              id="a2hs-sub"
              className="mt-1 text-[13px] leading-snug font-semibold text-body"
            >
              {variant === "ios" ? t("subIos") : t("subAndroid")}
            </p>
          </div>
        </div>

        {variant === "ios" ? (
          <>
            <ol className="mt-[18px] grid gap-2.5">
              {steps.map(({ Icon, label }, index) => (
                <li
                  key={label}
                  className="flex items-center gap-3 rounded-[18px] border-[3px] border-ox bg-cream px-3.5 py-2.5"
                >
                  <span className="grid size-9 flex-none place-items-center rounded-full border-[3px] border-ox bg-yolk text-ox">
                    <Icon className="size-[19px]" />
                  </span>
                  <span className="text-[13px] font-bold text-ox">
                    {/* Eastern Arabic digits in Arabic, like every other
                        number in the shop. No trailing full stop: it is
                        bidi-neutral, so in RTL it hops to the wrong side of
                        the digit and `١.` renders as `.١`. */}
                    <span className="me-2 text-red">
                      {formatNumber(index + 1, locale)}
                    </span>
                    {label}
                  </span>
                </li>
              ))}
            </ol>
            <button
              ref={primaryRef}
              type="button"
              onClick={dismiss}
              className="btn btn-lg mt-[18px] w-full bg-yolk text-ox sh-5 btn-lift"
            >
              {t("got")}
            </button>
          </>
        ) : (
          <div className="mt-[18px] grid gap-2.5">
            <button
              ref={primaryRef}
              type="button"
              onClick={install}
              className="btn btn-lg w-full bg-red text-white sh-5 btn-lift"
            >
              {t("install")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="btn btn-sm w-full border-transparent text-[12.5px] text-body hover:text-ox"
            >
              {t("later")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
