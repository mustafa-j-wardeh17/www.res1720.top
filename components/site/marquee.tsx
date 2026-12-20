"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Characters in one half of the strip: wider than any ordinary window. */
const HALF_CHARS = 170;
/** The separator and the space around it, counted in characters. */
const SEPARATOR_CHARS = 3;

/**
 * Edge-to-edge scrolling strip of display type.
 *
 * The track is two identical halves. The `mq` keyframes slide it by exactly one
 * of them, so the moment the loop starts over looks the same as the moment it
 * ended. It travels the way the language is read past: to the left on an
 * English page, to the right on an Arabic one (see `.animate-marquee` in
 * app/globals.css).
 *
 * The phrases belong to the owner and can be any length, so nothing here counts
 * on it: short ones are repeated until a half covers the window, the CSS never
 * lets a half be narrower than the window, and the speed is set by distance
 * rather than by time, which keeps both languages at the same pace.
 */
export function Marquee({
  items,
  speed = 2.9,
  className,
  trackClassName,
}: {
  items: string[];
  /** How far the strip travels in a second, in font sizes. */
  speed?: number;
  className?: string;
  /** Type and colour. An `animation-duration` here is the pace until the
      script has measured the text, or for good when there is no script. */
  trackClassName?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    // The playback rate, not the duration: a new duration would make a strip
    // that is already moving jump to another position.
    const setPace = () => {
      const half = track.offsetWidth / 2;
      const fontSize = parseFloat(getComputedStyle(track).fontSize);
      if (!half || matchMedia("(prefers-reduced-motion: reduce)").matches)
        return;

      for (const animation of track.getAnimations()) {
        const duration = animation.effect?.getComputedTiming().duration;
        if (typeof duration !== "number") continue;
        animation.updatePlaybackRate(
          (duration / 1000) * ((speed * fontSize) / half),
        );
      }
    };

    // The width changes with the window, with new phrases, and when the display
    // font replaces its fallback. The observer also reports the first size.
    const observer = new ResizeObserver(setPace);
    observer.observe(track);
    return () => observer.disconnect();
  }, [speed]);

  const chars = items.reduce(
    (sum, item) => sum + item.length + SEPARATOR_CHARS,
    0,
  );
  if (!chars) return null;

  const phrases = Array.from(
    { length: Math.ceil(HALF_CHARS / chars) },
    () => items,
  ).flat();

  return (
    <div className={cn("overflow-hidden py-2", className)}>
      <div
        ref={trackRef}
        aria-hidden
        className={cn("marquee-track animate-marquee display", trackClassName)}
      >
        {[0, 1].map((half) => (
          <div key={half} className="marquee-half">
            {phrases.map((phrase, i) => (
              <span key={i} className="marquee-phrase">
                {phrase}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
