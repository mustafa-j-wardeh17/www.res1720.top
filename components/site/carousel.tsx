"use client";

import { Children, useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { isRtl } from "@/i18n/routing";
import { cn, formatNumber } from "@/lib/utils";
import { ArrowIcon, BackIcon } from "@/components/ui/icons";
import { useRail } from "./use-rail";


type Variant = "cards" | "wide" | "gallery" | "tiles";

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
  const rail = useRail(track, rtl, false, true);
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
