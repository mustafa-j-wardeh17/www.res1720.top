"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
  type SVGProps,
} from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { cn, formatNumber } from "@/lib/utils";
import {
  AddSquareIcon,
  CheckIcon,
  ExternalIcon,
  KebabIcon,
  LinkIcon,
  MoreDotsIcon,
  PointerArrowIcon,
  ShareIosIcon,
} from "@/components/ui/icons";
import { useScrollLock } from "./motion-provider";

/**
 * The add-to-home-screen sheet.
 *
 * Asked on phones only, at most once per browser session, and on a schedule
 * that backs off: on the first visit, then in a session at least a day later,
 * then in one at least a week after that, and then never again. Anyone who has
 * installed is never asked. An ask counts when the sheet appears, not when it
 * is answered, so ignoring it moves the schedule on just like "Not now".
 *
 * A website can only install itself in one place: Chromium on Android (Chrome,
 * Edge, Samsung Internet, Opera). Those browsers hand us `beforeinstallprompt`,
 * and the sheet's INSTALL button is a real one-tap install.
 *
 * Everywhere else the browser keeps "Add to Home Screen" in its own menu, out
 * of reach of the page: Apple has no install API on iOS, in any browser, and
 * Firefox on Android has none either. There the sheet is a guide written for
 * the browser in hand: its own words, its own steps, and an arrow at the edge
 * of the screen where its button actually is.
 *
 * Inside a social app (Instagram, Facebook, TikTok…) nothing can install at
 * all, so the sheet's only job is to get the visitor into a real browser.
 */

/** Namespaced to read as a pair with the `sf_intro_seen` cookie. */
const STATE_KEY = "sf_a2hs";

/** Set in sessionStorage once the sheet has been shown in this session. */
const SESSION_KEY = "sf_a2hs_session";

const DAY_MS = 86_400_000;

/**
 * The minimum gap before each re-ask: `[before the 2nd, before the 3rd]`. The
 * schedule ends with this list, so there is no 4th ask. To change the
 * cadence, edit the list.
 */
const ASK_GAPS_MS = [1 * DAY_MS, 7 * DAY_MS];
const MAX_ASKS = ASK_GAPS_MS.length + 1;

/** Breathing room between the intro curtain lifting and the sheet arriving. */
const SETTLE_MS = 900;

/** Kept in step with `.a2hs-sheet`'s transition in app/globals.css. */
const SLIDE_MS = 550;

/** How long COPY LINK reads LINK COPIED before going back. */
const COPIED_MS = 2400;

/** Chrome's install event, still absent from the DOM lib typings. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/* ── Storage ─────────────────────────────────────────────────────────────── */

interface AskState {
  /** How many times the sheet has been shown. */
  asks: number;
  /** When it was last shown, as epoch ms. */
  last: number;
  /** Installed through the sheet or the browser. Ends the schedule. */
  installed?: boolean;
}

/**
 * The visitor's place in the schedule. Throws if storage is blocked; callers
 * then stay quiet, because without storage every page load would be a
 * "first visit".
 */
function readState(): AskState {
  const raw = localStorage.getItem(STATE_KEY);
  if (!raw) return { asks: 0, last: 0 };
  try {
    const parsed = JSON.parse(raw) as Partial<AskState>;
    return {
      asks: Number(parsed.asks) || 0,
      last: Number(parsed.last) || 0,
      installed: parsed.installed === true,
    };
  } catch {
    return { asks: 0, last: 0 };
  }
}

function writeState(state: AskState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Storage went away mid-visit. The session flag still holds for this tab.
  }
}

/** Whether this session may show the sheet. */
function mayAsk(): boolean {
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return false;
    const state = readState();
    if (state.installed || state.asks >= MAX_ASKS) return false;
    if (state.asks === 0) return true;
    return Date.now() - state.last >= ASK_GAPS_MS[state.asks - 1];
  } catch {
    return false;
  }
}

function recordAsk(): void {
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
    const state = readState();
    writeState({ ...state, asks: state.asks + 1, last: Date.now() });
  } catch {
    // mayAsk() already read storage this visit, so this is a race with the
    // visitor clearing it. Nothing to do.
  }
}

function recordInstalled(): void {
  try {
    writeState({ ...readState(), installed: true });
  } catch {
    // See writeState().
  }
}

function isInstalled(): boolean {
  try {
    return readState().installed === true;
  } catch {
    return false;
  }
}

/* ── The install event, caught early ─────────────────────────────────────── */

// Chrome can fire `beforeinstallprompt` before React hydrates. That happens on
// any visit where the service worker is already registered, and a listener added
// in an effect would miss it. So it is caught here, when the module loads, and
// kept until the component asks for it.
let earlyPrompt: InstallPromptEvent | null = null;
let onPrompt: ((event: InstallPromptEvent) => void) | null = null;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Desktop Chrome fires this as well, and the sheet is for phones only.
    if (!/android/i.test(navigator.userAgent) || isInstalled()) return;
    // On phones the install offer is ours, so Chrome's mini-infobar is always
    // held back, including between asks. Otherwise it would show exactly the
    // nagging the schedule exists to prevent. Chrome's menu still offers
    // "Install app" at any time.
    event.preventDefault();
    earlyPrompt = event as InstallPromptEvent;
    onPrompt?.(earlyPrompt);
  });

  // An install from the browser's own menu, at any time, ends the schedule.
  window.addEventListener("appinstalled", recordInstalled);
}

/* ── Which browser is this ───────────────────────────────────────────────── */

type Browser = "safari" | "chrome" | "firefox" | "edge" | "opera" | "other";

type HostApp =
  | "instagram"
  | "facebook"
  | "messenger"
  | "tiktok"
  | "snapchat"
  | "x"
  | "linkedin"
  | "google"
  | "other";

/** What the sheet offers. */
type Guide =
  /** Chromium on Android: a real install button. */
  | "prompt"
  /** Safari on iPhone or iPad. */
  | "safari"
  /** Chrome, Edge, Firefox, Opera… on iOS 16.4+, all through their Share menu. */
  | "ios-browser"
  /** Firefox on Android: no install event, but a menu entry. */
  | "android-firefox"
  /** A social app's built-in browser, which cannot install anything. */
  | "in-app";

interface Device {
  guide: Guide;
  browser: Browser;
  app: HostApp;
  ipad: boolean;
  /** Safari's major version (26, 18…), 0 when unknown. */
  safariMajor: number;
  /**
   * Whether the phone's own interface is right-to-left. That decides which
   * side the browser's buttons are on. It can differ from the page's locale:
   * an Arabic page can be open on an English iPhone.
   */
  uiRtl: boolean;
}

/** Order matters: Messenger's agent also carries Facebook's tokens. */
const IN_APP: ReadonlyArray<readonly [RegExp, HostApp]> = [
  [/Instagram/i, "instagram"],
  [/MessengerForiOS|MessengerLite|Orca-Android/i, "messenger"],
  [/FBAN|FBAV|FB_IAB|FBIOS/i, "facebook"],
  [/musical_ly|TikTok|BytedanceWebview|ByteLocale/i, "tiktok"],
  [/Snapchat/i, "snapchat"],
  [/Twitter/i, "x"],
  [/LinkedInApp/i, "linkedin"],
  [/\bGSA\//, "google"],
];

const RTL_LANG = /^(ar|fa|he|iw|ur|ps|ckb|yi|dv|sd|ug)\b/i;

function detectDevice(): Device | null {
  const nav = window.navigator;
  const ua = nav.userAgent || "";

  // An iPad on iPadOS 13+ reports itself as a Mac. The touch count still gives
  // it away.
  const ipad =
    /ipad/i.test(ua) || (/macintosh/i.test(ua) && nav.maxTouchPoints > 1);
  const ios = ipad || /iphone|ipod/i.test(ua);
  const android = /android/i.test(ua);
  if (!ios && !android) return null;

  const base = {
    app: "other" as HostApp,
    browser: "other" as Browser,
    ipad,
    safariMajor: 0,
    uiRtl: RTL_LANG.test(nav.languages?.[0] ?? nav.language ?? ""),
  };

  // A web view with no browser around it. On iOS that means a WKWebView, which
  // drops the "Safari/" token every real iOS browser keeps. On Android it is
  // the "; wv)" marker.
  const known = IN_APP.find(([pattern]) => pattern.test(ua))?.[1];
  const webview = ios ? !/Safari\//.test(ua) : /;\s?wv\)/.test(ua);
  if (known || webview) {
    return {
      ...base,
      guide: "in-app",
      app: known ?? "other",
      browser: ios ? "safari" : "other",
    };
  }

  if (ios) {
    const browser: Browser = /CriOS/.test(ua)
      ? "chrome"
      : /FxiOS/.test(ua)
        ? "firefox"
        : /EdgiOS/.test(ua)
          ? "edge"
          : /OPiOS|OPT\//.test(ua)
            ? "opera"
            : /Ddg\/|YaBrowser/.test(ua)
              ? "other"
              : "safari";

    if (browser !== "safari") return { ...base, guide: "ios-browser", browser };

    // From Safari 26 the UA's OS version is frozen, but "Version/" still
    // reports Safari's own version, and that is what changed the toolbar.
    const major = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
    return { ...base, guide: "safari", browser, safariMajor: major };
  }

  if (/Firefox\//.test(ua)) {
    return { ...base, guide: "android-firefox", browser: "firefox" };
  }
  return { ...base, guide: "prompt", browser: "chrome" };
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/* ── Where the browser's button is ───────────────────────────────────────── */

type Side = "left" | "right" | "center";
type Hint = { edge: "top" | "bottom"; side: Side };

/**
 * The edge of the screen that holds the button step one names, or null where
 * it varies too much to point at with confidence. A wrong arrow is worse than
 * none.
 */
function hintFor(device: Device): Hint | null {
  const end: Side = device.uiRtl ? "left" : "right";

  if (device.guide === "safari") {
    // iPad Safari keeps Share in the top toolbar.
    if (device.ipad) return { edge: "top", side: end };
    // iPhone Safari 26's compact bar hides Share behind "•••" at its far end.
    // Earlier versions have Share in the middle of the bottom toolbar.
    return {
      edge: "bottom",
      side: device.safariMajor >= 26 ? end : "center",
    };
  }

  // Chrome on iOS puts Share at the end of its address bar, which is at the top.
  if (device.guide === "ios-browser" && device.browser === "chrome") {
    return { edge: "top", side: end };
  }

  return null;
}

/* ── Waiting for the intro ───────────────────────────────────────────────── */

/**
 * Runs `cb` once the intro curtain is off the screen, plus a beat.
 *
 * A fixed delay was the obvious approach and the wrong one: the curtain runs
 * about 4.7s but the visitor can end it early with SKIP or Escape, and either
 * way this would be guessing at a number that lives in another component. The
 * curtain unmounts itself when it lifts, so its absence from the DOM is the
 * real signal. On a return visit the curtain is never mounted, so this
 * resolves on the first check.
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

/* ── Clipboard ───────────────────────────────────────────────────────────── */

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older in-app web views have no async clipboard, but a selection copy
    // still works inside the tap that asked for it.
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;top:0;opacity:0;pointer-events:none";
  document.body.appendChild(field);
  field.select();
  field.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  field.remove();
  return ok;
}

/**
 * The steps for this browser, in its own words. `rich` renders one message
 * with the label chip and the browser's name filled in.
 */
function stepsFor(
  d: Device,
  rich: (key: string, values?: Record<string, string>) => ReactNode,
): Step[] {
  const add: Step = {
    Icon: AddSquareIcon,
    text: rich("stepAdd"),
    note: rich("stepAddNote"),
  };
  const confirm: Step = { Icon: CheckIcon, text: rich("stepConfirm") };

  switch (d.guide) {
    case "safari": {
      const first: Step = d.ipad
        ? { Icon: ShareIosIcon, text: rich("stepShareTop") }
        : d.safariMajor >= 26
          ? { Icon: MoreDotsIcon, text: rich("stepSafariMore") }
          : { Icon: ShareIosIcon, text: rich("stepShareBottom") };
      return [first, add, confirm];
    }
    case "ios-browser":
      return [
        d.browser === "chrome"
          ? { Icon: ShareIosIcon, text: rich("stepChromeShare") }
          : {
              Icon: ShareIosIcon,
              text: rich("stepBrowserShare"),
            },
        add,
        confirm,
      ];
    case "android-firefox":
      return [
        { Icon: KebabIcon, text: rich("stepFirefoxMenu") },
        {
          Icon: AddSquareIcon,
          text: rich("stepFirefoxAdd"),
          note: rich("stepFirefoxNote"),
        },
        confirm,
      ];
    case "in-app":
      return [
        { Icon: MoreDotsIcon, text: rich("stepInAppMenu") },
        {
          Icon: ExternalIcon,
          text: rich("stepInAppOpen"),
          note: rich("stepInAppNote"),
        },
      ];
    default:
      return [];
  }
}

/* ── The sheet ───────────────────────────────────────────────────────────── */

type Stage = "offer" | "done";

interface Step {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  text: ReactNode;
  note?: ReactNode;
}

/** A browser's own label, styled as a chip so it reads as "look for this". */
const chip = (chunks: ReactNode) => (
  <b className="rounded-[6px] bg-yolk/70 px-1 py-px font-extrabold whitespace-nowrap text-ox">
    {chunks}
  </b>
);

export function InstallPrompt() {
  const t = useTranslations("a2hs");
  const tc = useTranslations("common");
  const locale = useLocale();

  const [device, setDevice] = useState<Device | null>(null);
  // Split from `device` so the sheet gets one painted frame off-screen to
  // slide up from, instead of appearing already in place.
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("offer");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const deferred = useRef<InstallPromptEvent | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const closing = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Decide whether to ask, and what.
  useEffect(() => {
    // Opened from the home screen. On Android the installed app shares storage
    // with Chrome, so this also stops the browser from asking again.
    if (isStandalone()) {
      recordInstalled();
      return;
    }
    if (!mayAsk()) return;
    const found = detectDevice();
    if (!found) return;

    let cancelIntro: (() => void) | undefined;
    const reveal = () => {
      if (cancelIntro) return;
      cancelIntro = afterIntro(() => {
        recordAsk();
        returnFocus.current = document.activeElement as HTMLElement | null;
        setDevice(found);
      });
    };

    if (found.guide !== "prompt") {
      reveal();
      return () => cancelIntro?.();
    }

    // Chrome fires `beforeinstallprompt` only for a page controlled by a
    // service worker with a fetch handler. public/sw.js does nothing else.
    // It is registered only here, so nobody who will never see an install
    // button gets a worker.
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Unsupported, blocked by policy, or an insecure origin. The event
        // never comes, so the sheet is never shown.
      });
    }

    // The sheet waits for the event, because Chrome fires it only once the
    // app is actually installable. Showing an INSTALL button before then would
    // promise something the browser might refuse.
    const take = (event: InstallPromptEvent) => {
      deferred.current = event;
      reveal();
    };
    if (earlyPrompt) take(earlyPrompt);
    onPrompt = take;

    return () => {
      onPrompt = null;
      cancelIntro?.();
    };
  }, []);

  // Off-screen frame first, then slide.
  useEffect(() => {
    if (!device) return;
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => setOpen(true)),
    );
    return () => cancelAnimationFrame(frame);
  }, [device]);

  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
      clearTimeout(copyTimer.current);
    },
    [],
  );

  const dismiss = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setOpen(false);
    closeTimer.current = setTimeout(() => {
      setDevice(null);
      closing.current = false;
      returnFocus.current?.focus?.({ preventScroll: true });
    }, SLIDE_MS + 20);
  }, []);

  // Same overlay contract as the cart drawer: freeze the page, take Escape,
  // and put focus on the action rather than leaving it behind the scrim. Tab
  // stays inside the sheet while it is up.
  useScrollLock(device !== null);
  useEffect(() => {
    if (!device) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismiss();
        return;
      }
      const dialog = dialogRef.current;
      if (event.key !== "Tab" || !dialog) return;

      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>("button:not([disabled])"),
      ).filter((el) => el.tabIndex >= 0);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;

      const active = document.activeElement;
      const outside = !dialog.contains(active);
      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    };

    // Installed some other way while the sheet was up, e.g. from Chrome's own
    // menu. The sheet confirms it rather than going on asking.
    const onInstalled = () => {
      recordInstalled();
      deferred.current = null;
      earlyPrompt = null;
      setStage("done");
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("appinstalled", onInstalled);
    const focus = setTimeout(
      () => primaryRef.current?.focus({ preventScroll: true }),
      SLIDE_MS,
    );

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("appinstalled", onInstalled);
      clearTimeout(focus);
    };
  }, [device, dismiss]);

  // The DONE button replaces the one that had focus. Move focus to it.
  useEffect(() => {
    if (stage === "done") primaryRef.current?.focus({ preventScroll: true });
  }, [stage]);

  const install = async () => {
    const event = deferred.current;
    if (!event) {
      dismiss();
      return;
    }
    // The event can be used once. Drop it before awaiting so a second tap
    // cannot reach a spent prompt.
    deferred.current = null;
    earlyPrompt = null;
    setBusy(true);
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      if (outcome === "accepted") {
        recordInstalled();
        setStage("done");
        return;
      }
    } catch {
      // The gesture expired or Chrome already consumed the event. Either way
      // the sheet has said its piece.
    } finally {
      setBusy(false);
    }
    dismiss();
  };

  const copyLink = async () => {
    const ok = await copyText(window.location.href);
    // The selection fallback can take focus. Put it back on the button.
    primaryRef.current?.focus({ preventScroll: true });
    if (!ok) return;
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  if (!device) return null;

  const browserName = t(`browser.${device.browser}`);
  const appName = t(`app.${device.app}`);
  const hint = stage === "offer" ? hintFor(device) : null;

  const steps = stepsFor(device, (key, values) =>
    t.rich(key, { b: chip, browser: browserName, ...values }),
  );

  const sub =
    stage === "done"
      ? t("doneSub")
      : device.guide === "prompt"
        ? t("subPrompt")
        : device.guide === "in-app"
          ? t("subInApp", { app: appName, browser: browserName })
          : t("subGuide");

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="a2hs-title"
      aria-describedby="a2hs-sub"
      className={cn("fixed inset-0 z-[990]", open && "a2hs-open")}
    >
      {/* Out of the tab order: Escape and the sheet's own buttons close it
          from the keyboard. This is the tap-outside target. */}
      <button
        type="button"
        tabIndex={-1}
        onClick={dismiss}
        aria-label={tc("close")}
        className="a2hs-scrim absolute inset-0 w-full cursor-default bg-ink/60 backdrop-blur-[3px]"
      />

      {hint?.edge === "top" && (
        <HintCue edge="top" side={hint.side} label={t("hint")} />
      )}

      <div className="a2hs-sheet absolute inset-x-0 bottom-0 mx-auto max-w-[520px] rounded-t-[30px] border-x-[6px] border-t-[6px] border-ox bg-cream2 px-5 pt-3 pb-[calc(22px+env(safe-area-inset-bottom,0px))] shadow-[0_-14px_40px_rgb(0_0_0_/_0.32)]">
        <span
          aria-hidden
          className="mx-auto mb-4 block h-1.5 w-11 rounded-full bg-ox/25"
        />

        <div className="flex items-center gap-3.5">
          <span className="relative flex-none">
            <span className="grid size-[62px] place-items-center overflow-hidden rounded-[18px] border-4 border-ox bg-cream sh-4">
              <Image
                src="/favicon/icon-192.png"
                alt={t("iconAlt")}
                width={62}
                height={62}
                className="size-full object-cover"
              />
            </span>
            {stage === "done" && (
              <span
                aria-hidden
                className="a2hs-done-badge absolute -end-2 -bottom-2 grid size-7 place-items-center rounded-full border-[3px] border-ox bg-grass text-white"
              >
                <CheckIcon className="size-3.5" />
              </span>
            )}
          </span>
          {/* Live, so the switch to the "all set" state is announced. */}
          <div className="min-w-0" aria-live="polite">
            <h2
              id="a2hs-title"
              className="display text-[23px] leading-[1.06] text-ox"
            >
              {stage === "done" ? t("doneTitle") : t("title")}
            </h2>
            <p
              id="a2hs-sub"
              className="mt-1 text-[13px] leading-snug font-semibold text-body"
            >
              {sub}
            </p>
          </div>
        </div>

        {stage === "done" ? (
          <button
            ref={primaryRef}
            type="button"
            onClick={dismiss}
            className="btn btn-lg mt-[18px] w-full bg-yolk text-ox sh-5 btn-lift"
          >
            {t("done")}
          </button>
        ) : device.guide === "prompt" ? (
          <div className="mt-[18px] grid gap-2.5">
            <button
              ref={primaryRef}
              type="button"
              onClick={install}
              disabled={busy}
              aria-busy={busy}
              className="btn btn-lg w-full bg-red text-white sh-5 btn-lift disabled:opacity-70"
            >
              {t("install")}
            </button>
            <LaterButton onClick={dismiss} label={t("later")} />
          </div>
        ) : (
          <>
            <ol className="mt-[18px] grid gap-2.5">
              {steps.map(({ Icon, text, note }, index) => (
                <li
                  key={index}
                  style={{ "--i": index } as CSSProperties}
                  className="a2hs-step flex items-center gap-3 rounded-[18px] border-[3px] border-ox bg-cream px-3.5 py-2.5"
                >
                  <span className="grid size-9 flex-none place-items-center rounded-full border-[3px] border-ox bg-yolk text-ox">
                    <Icon className="size-[19px]" />
                  </span>
                  <span className="min-w-0 text-[13px] leading-snug font-bold text-ox">
                    {/* Eastern Arabic digits in Arabic, like every other
                        number in the shop. No trailing full stop: it is
                        bidi-neutral, so in RTL it hops to the wrong side of
                        the digit and `١.` renders as `.١`. */}
                    <span className="me-2 text-red">
                      {formatNumber(index + 1, locale)}
                    </span>
                    {text}
                    {note && (
                      <span className="mt-0.5 block text-[11.5px] font-semibold text-body">
                        {note}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>

            {device.guide === "in-app" ? (
              <div className="mt-[18px] grid gap-2.5">
                <button
                  ref={primaryRef}
                  type="button"
                  onClick={copyLink}
                  className={cn(
                    "btn btn-lg w-full sh-5 btn-lift",
                    copied ? "bg-grass text-white" : "bg-red text-white",
                  )}
                >
                  {copied ? (
                    <CheckIcon className="size-[17px]" />
                  ) : (
                    <LinkIcon className="size-[17px]" />
                  )}
                  {copied ? t("copied") : t("copy")}
                </button>
                <LaterButton onClick={dismiss} label={t("later")} />
                <p className="sr-only" aria-live="polite">
                  {copied ? t("copied") : ""}
                </p>
              </div>
            ) : (
              <button
                ref={primaryRef}
                type="button"
                onClick={dismiss}
                className="btn btn-lg mt-[18px] w-full bg-yolk text-ox sh-5 btn-lift"
              >
                {t("got")}
              </button>
            )}
          </>
        )}

        {hint?.edge === "bottom" && (
          <HintCue edge="bottom" side={hint.side} label={t("hint")} />
        )}
      </div>
    </div>
  );
}

function LaterButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn btn-sm w-full border-transparent text-[12.5px] text-body hover:text-ox"
    >
      {label}
    </button>
  );
}

/**
 * The bouncing "it is here" arrow. At the top it floats over the scrim under
 * the browser's top toolbar. At the bottom it sits at the foot of the sheet,
 * just above the bottom toolbar. Decorative: the step text already says where
 * the button is, so assistive tech skips it.
 */
function HintCue({
  edge,
  side,
  label,
}: {
  edge: "top" | "bottom";
  side: Side;
  label: string;
}) {
  const pill = (
    <span className="rounded-full border-[3px] border-ox bg-yolk px-2.5 pt-1 pb-0.5 text-[11px] leading-none font-extrabold tracking-[0.08em] text-ox sh-4">
      {label}
    </span>
  );
  const arrow = (
    <PointerArrowIcon className="a2hs-hint-arrow size-[34px] text-yolk drop-shadow-[0_3px_0_rgb(76_0_22_/_0.35)]" />
  );

  if (edge === "top") {
    return (
      <div
        aria-hidden
        className={cn(
          "a2hs-hint a2hs-hint-up pointer-events-none absolute top-[calc(env(safe-area-inset-top,0px)+6px)] flex flex-col items-center gap-1",
          side === "right" && "right-4",
          side === "left" && "left-4",
          side === "center" && "left-1/2 -translate-x-1/2",
        )}
      >
        {arrow}
        {pill}
      </div>
    );
  }

  return (
    <div
      aria-hidden
      className={cn(
        "a2hs-hint pointer-events-none mt-3 flex w-max flex-col items-center gap-1",
        side === "right" && "ml-auto",
        side === "left" && "mr-auto",
        side === "center" && "mx-auto",
      )}
    >
      {pill}
      {arrow}
    </div>
  );
}
