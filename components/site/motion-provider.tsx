"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { usePathname } from "@/i18n/navigation";

type ScrollToTarget = number | HTMLElement;

interface MotionApi {
  /** Smooth-scroll through Lenis when it is running, else native. */
  scrollTo: (target: ScrollToTarget, opts?: { smooth?: boolean }) => void;
  /**
   * Freezes the page behind an overlay until the returned function is called.
   * Each overlay holds its own: the page moves again only once the last one
   * lets go, so the cart closing can never free the page under the intro.
   */
  holdScroll: () => () => void;
  /**
   * Hands an element to the motion layer and returns the function that takes
   * it back. Called from a ref (see `useMotionMark`), so only ever with an
   * element React has already hydrated.
   */
  track: (el: HTMLElement, kind: MotionKind) => () => void;
}

const MotionContext = createContext<MotionApi>({
  scrollTo: () => {},
  holdScroll: () => () => {},
  track: () => () => {},
});

export const useMotion = () => useContext(MotionContext);

/** Holds the page still for as long as `active` is true. */
export function useScrollLock(active: boolean) {
  const { holdScroll } = useMotion();
  useEffect(() => (active ? holdScroll() : undefined), [active, holdScroll]);
}

/**
 * A ref that gives its element an entrance (`reveal`) or a parallax drift
 * (`para`), and takes it away again when the element goes.
 *
 * A ref, not a search of the page: GSAP writes inline styles, and the page
 * arrives as server HTML that React hydrates later, one Suspense boundary at a
 * time. Styling an element React has not hydrated yet makes its attributes
 * disagree with what React renders (a hydration error). React attaches a ref
 * only once the element is its own.
 */
export function useMotionMark(kind: MotionKind) {
  const { track } = useMotion();
  return useCallback(
    (el: HTMLElement | null) => (el ? track(el, kind) : undefined),
    [track, kind],
  );
}

type Lenis = {
  raf: (time: number) => void;
  destroy: () => void;
  stop: () => void;
  start: () => void;
  resize: () => void;
  on: (event: string, cb: () => void) => void;
  scrollTo: (
    target: number | HTMLElement,
    opts?: { immediate?: boolean; duration?: number; force?: boolean },
  ) => void;
};

/**
 * The endless decorative animations. Kept in step with the rule of the same
 * name in app/globals.css.
 */
const DECORATIONS =
  ".marquee-track, .floaty, .floaty-slow, .rider, .animate-bob, .lazy-frame, [class*='animate-[blink']";

/** What a marked element gets: an entrance, or a parallax drift. */
export type MotionKind = "reveal" | "para";

/**
 * Resolves once the window has stood still for two frames running and nothing
 * has turned the wheel for a moment. Frames, not a timer: the browser finishes
 * a wheel's glide off the main thread, so on a busy page "no scroll event for
 * a while" can still be mid-glide.
 */
function scrollRests(quiet = 160) {
  return new Promise<void>((resolve) => {
    let lastInput = performance.now();
    let lastY = window.scrollY;
    let stillFrames = 0;
    const input = () => {
      lastInput = performance.now();
    };
    const check = () => {
      const y = window.scrollY;
      stillFrames = y === lastY ? stillFrames + 1 : 0;
      lastY = y;
      if (stillFrames >= 2 && performance.now() - lastInput > quiet) {
        window.removeEventListener("wheel", input);
        window.removeEventListener("scroll", input);
        resolve();
      } else {
        requestAnimationFrame(check);
      }
    };
    window.addEventListener("wheel", input, { passive: true });
    window.addEventListener("scroll", input, { passive: true });
    requestAnimationFrame(check);
  });
}

/**
 * The whole storefront motion layer: scroll reveals, parallax blobs, and Lenis
 * inertial scrolling — on native IntersectionObserver and CSS transitions, so
 * nothing heavy runs while the page loads.
 *
 * Triggers follow the page as it actually arrives rather than the address:
 * each marked element (`Reveal`, `Parallax`) hands itself over through a ref
 * once React has hydrated or mounted it, and takes its trigger with it when it
 * goes, so a page streamed in after the loading spinner is wired up as it
 * lands, before anything is painted.
 *
 * Lenis never fights the browser over where the window is. It is not created
 * until the page runs and the wheel has come to rest, it starts from wherever
 * the visitor already scrolled to, and after a page change it adopts the
 * position Next.js chose (the top, or the old spot when going back) instead
 * of gliding on from the last page.
 *
 * Lenis is loaded dynamically, when the page is idle: it touches `window` at
 * import time and must never run during SSR. Bundles are self-hosted, so
 * `script-src 'self' 'strict-dynamic'` covers them.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const holds = useRef(0);

  const applyHolds = useCallback(() => {
    const held = holds.current > 0;
    document.body.classList.toggle("overflow-hidden", held);
    const lenis = lenisRef.current;
    if (held) lenis?.stop();
    else lenis?.start();
  }, []);

  // Every marked element, and what it gets. The observers are made in the
  // effect below; marks handed over before then wait in `waiting`.
  const waiting = useRef(new Map<HTMLElement, MotionKind>());
  const engine = useRef<{
    add: (el: HTMLElement, kind: MotionKind) => void;
    remove: (el: HTMLElement) => void;
  } | null>(null);

  const track = useCallback((el: HTMLElement, kind: MotionKind) => {
    const run = engine.current;
    if (run) run.add(el, kind);
    else waiting.current.set(el, kind);
    return () => {
      waiting.current.delete(el);
      engine.current?.remove(el);
    };
  }, []);

  const holdScroll = useCallback(() => {
    holds.current += 1;
    applyHolds();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      holds.current -= 1;
      applyHolds();
    };
  }, [applyHolds]);

  useEffect(() => {
    let disposed = false;
    const cleanups: Array<() => void> = [];

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;

    /* ── Reveals ───────────────────────────────────────────────────────────
       An IntersectionObserver instead of a scroll library: the browser works
       out visibility off the main thread, and nothing measures the page on
       load. A block already on screen when it arrives is left exactly as it
       is (no fade-out-then-in of content the visitor is reading); one below
       the fold is set back (`rv-wait`) and plays its entrance (`rv-show`,
       app/globals.css) when it scrolls 10% into view. Once only. */
    const revealIO = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            revealIO.unobserve(el);
            if (el.classList.contains("rv-wait")) {
              el.classList.add("rv-show");
              el.classList.remove("rv-wait");
            }
          } else if (!el.dataset.rvSeen && entry.boundingClientRect.top > 0) {
            el.classList.add("rv-wait");
          }
          el.dataset.rvSeen = "1";
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );

    /* ── Parallax ──────────────────────────────────────────────────────────
       A blob drifts up by `66% × depth` of its height while its section
       crosses the screen. Only blobs whose section is on screen are moved,
       reads are batched before writes, and at most once a frame. */
    const blobs = new Map<HTMLElement, { section: Element; depth: number }>();
    const onScreen = new Set<HTMLElement>();
    let frame = 0;
    const paint = () => {
      frame = 0;
      const vh = window.innerHeight;
      const moves: [HTMLElement, number][] = [];
      for (const el of onScreen) {
        const blob = blobs.get(el);
        if (!blob) continue;
        const box = blob.section.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, (vh - box.top) / (vh + box.height)));
        moves.push([el, -66 * blob.depth * progress]);
      }
      for (const [el, y] of moves) el.style.transform = `translate3d(0,${y.toFixed(2)}%,0)`;
    };
    const schedule = () => {
      if (!frame && onScreen.size) frame = requestAnimationFrame(paint);
    };
    const sectionIO = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        for (const [el, blob] of blobs) {
          if (blob.section !== entry.target) continue;
          if (entry.isIntersecting) onScreen.add(el);
          else onScreen.delete(el);
        }
      }
      schedule();
    });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    const add = (el: HTMLElement, kind: MotionKind) => {
      if (reduced) return;
      if (kind === "reveal") {
        revealIO.observe(el);
        return;
      }
      const depth = parseFloat(el.dataset.para ?? "0.2") || 0.2;
      const section = el.closest("[data-sec]") ?? el;
      blobs.set(el, { section, depth });
      sectionIO.observe(section);
    };
    const remove = (el: HTMLElement) => {
      revealIO.unobserve(el);
      el.classList.remove("rv-wait", "rv-show");
      if (blobs.has(el)) {
        const { section } = blobs.get(el)!;
        blobs.delete(el);
        onScreen.delete(el);
        if (![...blobs.values()].some((b) => b.section === section)) {
          sectionIO.unobserve(section);
        }
      }
    };

    /* ── Decorations ───────────────────────────────────────────────────────
       The endless ones — tickers, floating stickers, the bobbing burger, the
       rider on the delivery map, photo loaders — cost a repaint or a style
       pass every frame.
       Measured on a mid-range phone they were most of the page's main-thread
       time. So they start only once the page has loaded and gone quiet
       (`motion-ready` on <html>), and each one stops while it is off screen
       (`data-anim="off"`). Both rules are in app/globals.css. */
    const root = document.documentElement;
    // Safari has no requestIdleCallback.
    const idle = (cb: () => void, timeout = 2500) =>
      window.requestIdleCallback
        ? window.requestIdleCallback(cb, { timeout })
        : window.setTimeout(cb, 1200);
    const markReady = () => idle(() => root.classList.add("motion-ready"));
    if (document.readyState === "complete") markReady();
    else window.addEventListener("load", markReady, { once: true });

    const decorIO = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        (entry.target as HTMLElement).dataset.anim = entry.isIntersecting ? "on" : "off";
      }
    });
    let scan = 0;
    const rescan = () => {
      clearTimeout(scan);
      scan = window.setTimeout(() => {
        // Observing an element twice is a no-op, so a full rescan is safe.
        document.querySelectorAll<HTMLElement>(DECORATIONS).forEach((el) => decorIO.observe(el));
      }, 250);
    };
    rescan();
    const arrivals = new MutationObserver(rescan);
    arrivals.observe(document.body, { childList: true, subtree: true });

    cleanups.push(() => {
      window.removeEventListener("load", markReady);
      clearTimeout(scan);
      arrivals.disconnect();
      decorIO.disconnect();
    });

    engine.current = { add, remove };
    for (const [el, kind] of waiting.current) add(el, kind);
    waiting.current.clear();

    cleanups.push(() => {
      engine.current = null;
      revealIO.disconnect();
      sectionIO.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    });

    // Inertial scrolling is a pointer-fine, motion-allowed nicety. Touch
    // devices keep their native momentum, which always feels better. Loaded
    // once the page is idle: it is never what the first paint needs.
    if (!reduced && window.matchMedia("(pointer: fine)").matches) {
      idle(async () => {
        if (disposed) return;
        const { default: Lenis } = await import("lenis");
        // Taking over in the middle of a scroll the browser is still running
        // makes the two pull against each other for a frame or two: wait for
        // the wheel to rest. The page scrolls natively until then.
        await scrollRests();
        if (disposed) return;

        const lenis = new Lenis({
          lerp: 0.085,
          wheelMultiplier: 1,
          smoothWheel: true,
          autoRaf: true,
          // Following a link drops whatever glide is still running, so it
          // cannot carry on over the next page.
          stopInertiaOnNavigate: true,
        }) as unknown as Lenis;
        lenisRef.current = lenis;
        // An overlay that was already up before Lenis arrived: the intro.
        if (holds.current > 0) lenis.stop();

        cleanups.push(() => {
          lenis.destroy();
          lenisRef.current = null;
        });
      });
    }

    return () => {
      disposed = true;
      cleanups.forEach((fn) => fn());
    };
  }, []);

  // A new page. Next.js has just put the window where it belongs (the top, or
  // the old spot when going back); Lenis takes that as its own and lets go of
  // any glide left over from the last page, which would drag the window back.
  // A layout effect, so it happens before Lenis's next frame can.
  const firstPage = useRef(true);
  useLayoutEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    const lenis = lenisRef.current;
    if (!lenis) return;
    lenis.resize();
    lenis.scrollTo(window.scrollY, { immediate: true, force: true });
  }, [pathname]);

  const scrollTo = useCallback(
    (target: ScrollToTarget, opts?: { smooth?: boolean }) => {
      const smooth = opts?.smooth ?? true;
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(target, {
          immediate: !smooth,
          duration: smooth ? 1 : 0,
          // A jump is deliberate: it lands even while an overlay holds the page.
          force: !smooth,
        });
        return;
      }
      const top =
        typeof target === "number"
          ? target
          : target.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
    },
    [],
  );

  return (
    <MotionContext.Provider value={{ scrollTo, holdScroll, track }}>
      {children}
    </MotionContext.Provider>
  );
}
