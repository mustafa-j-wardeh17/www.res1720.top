"use client";

import { Children, useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { isRtl } from "@/i18n/routing";
import { cn, formatNumber } from "@/lib/utils";
import { ArrowIcon, BackIcon } from "@/components/ui/icons";
import { useRail } from "./use-rail";

/**
 * The storefront's one carousel.
 *
 * The browser's own scrolling does the geometry and the gestures — CSS scroll
 * snapping, so a swipe on a phone feels exactly like every other swipe on that
 * phone, with no library to download or start. Slide widths, the arrows, the
 * dots and the room a tilted card needs for its hard shadow are all in the
 * CAROUSEL block of app/globals.css. (It replaced Swiper: ~33 KB of script and
 * a layout pass per rail on every page load.)
 *
 * Three things are deliberate:
 *
 *   • **A fractional slide count.** Every breakpoint shows a sliver of the next
 *     card. That partial card is the affordance — it is what tells someone
 *     there is more to the right without a caption saying so.
 *   • **It disappears when it is not needed.** Once the slides all fit, the
 *     controls go, so the four best sellers read as a plain row on a desktop
 *     and as a swipeable deck on a phone. Same markup.
 *   • **Autoplay is a nicety, never the mechanism.** It is off under
 *     `prefers-reduced-motion`, waits while the rail is off screen, pauses on
 *     hover and focus, and stops for good once the visitor steers it.
 *
 * Children map one-to-one onto slides, which keeps the sections that use it as
 * server components — they render their own cards and hand them over.
 */

/**
 * Named for the geometry, not the content: `cards` tops out at four across,
 * `wide` at three, `gallery` at four-and-a-bit. The slides-per-view of each
 * breakpoint is in app/globals.css (`.sf-track[data-variant]`).
 */
type Variant = "cards" | "wide" | "gallery";

export function Carousel({
  children,
  label,
  variant = "cards",
  tone = "light",
  autoplay = 0,
  className,
  railClassName,
  showNavigation = true,
}: {
  children: React.ReactNode;
  /** Names the rail for screen readers — the section's own heading, usually. */
  label: string;
  variant?: Variant;
  /** `dark` swaps the controls' ink for cream, for the reviews band. */
  tone?: "light" | "dark";
  /** Delay in ms between auto-advances. 0 leaves autoplay off. */
  autoplay?: number;
  className?: string;
  railClassName?: string;
  showNavigation?: boolean;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  const rtl = isRtl(locale);
  const slides = Children.toArray(children);

  const track = useRef<HTMLDivElement>(null);
  const rail = useRail(track, rtl);
  const { stops, active, go, step } = rail;

  /* ── Autoplay ─────────────────────────────────────────────────────────── */
  const [steered, setSteered] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || autoplay <= 0) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [autoplay]);

  const running = autoplay > 0 && !reduced && !steered && !paused && visible && stops > 1;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      go(active + 1 >= stops ? 0 : active + 1);
    }, autoplay);
    return () => clearInterval(timer);
  }, [running, autoplay, active, stops, go]);

  const steer = useCallback(() => setSteered(true), []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    steer();
    // The arrow keys point where they point; which one means "next" flips.
    step((e.key === "ArrowRight") !== rtl ? 1 : -1);
  };

  const dark = tone === "dark";
  const locked = stops <= 1;

  return (
    <div
      className={cn("sf-clip", className)}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        ref={track}
        dir={rtl ? "rtl" : "ltr"}
        role="region"
        aria-roledescription="carousel"
        aria-label={label}
        tabIndex={locked ? -1 : 0}
        data-variant={variant}
        className={cn("sf-track", railClassName)}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          steer();
          rail.dragHandlers.onPointerDown(e);
        }}
        onWheel={steer}
        onTouchStart={steer}
        onClickCapture={rail.dragHandlers.onClickCapture}
        onDragStart={rail.dragHandlers.onDragStart}
      >
        {slides.map((slide, index) => (
          <div
            key={index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${formatNumber(index + 1, locale)} / ${formatNumber(slides.length, locale)}`}
            className="sf-slide"
          >
            {slide}
          </div>
        ))}
      </div>

      {/* One control cluster for every rail: step back, position, step on.
          It goes when everything already fits, so it never leaves a gap. */}
      {showNavigation && (
        <div
          className={cn(
            "mt-[clamp(20px,3vw,30px)] flex items-center justify-center gap-3.5",
            locked && "hidden",
          )}
        >
          <button
            type="button"
            aria-label={t("prev")}
            disabled={active <= 0}
            onClick={() => {
              steer();
              step(-1);
            }}
            className={cn("sf-nav", dark && "sf-nav-dark")}
          >
            <BackIcon className="size-[18px] rtl:-scale-x-100" />
          </button>

          <div className={cn("sf-dots", dark && "sf-dots-dark")}>
            {Array.from({ length: stops }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={t("goToSlide", { n: formatNumber(i + 1, locale) })}
                aria-current={i === active}
                onClick={() => {
                  steer();
                  go(i);
                }}
                className={cn("sf-dot", i === active && "sf-dot-on")}
              >
                <span className="sf-dot-i" />
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label={t("next")}
            disabled={active >= stops - 1}
            onClick={() => {
              steer();
              step(1);
            }}
            className={cn("sf-nav", dark && "sf-nav-dark")}
          >
            <ArrowIcon className="size-[18px] rtl:-scale-x-100" />
          </button>
        </div>
      )}
    </div>
  );
}
