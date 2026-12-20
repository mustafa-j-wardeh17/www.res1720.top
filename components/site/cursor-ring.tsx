"use client";

import { useEffect, useRef } from "react";
import { setStyleVars } from "@/lib/hooks/use-style-vars";

const INTERACTIVE = "[data-magnet],button,a,input,select,textarea,summary";

/**
 * The trailing ink ring that doubles in size over anything clickable.
 *
 * Pointer-fine only, and driven entirely by rAF + CSS variables so it never
 * enters the React render path.
 */
export function CursorRing() {
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      !window.matchMedia("(pointer: fine)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let targetX = -100;
    let targetY = -100;
    let x = -100;
    let y = -100;
    let scale = 1;
    let frame = 0;

    const onMove = (event: PointerEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      const el = event.target as Element | null;
      scale = el?.closest?.(INTERACTIVE) ? 2.1 : 1;
    };

    const loop = () => {
      x += (targetX - x) * 0.18;
      y += (targetY - y) * 0.18;
      setStyleVars(ringRef.current, {
        "--sf-x": `${x.toFixed(2)}px`,
        "--sf-y": `${y.toFixed(2)}px`,
        "--sf-scale": scale,
      });
      frame = requestAnimationFrame(loop);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div
      ref={ringRef}
      aria-hidden
      className="cursor-ring pointer-events-none fixed top-0 left-0 z-[9998] -mt-[17px] -ml-[17px] size-[34px] rounded-full border-[3px] border-ox mix-blend-multiply will-change-transform max-dt:hidden"
    />
  );
}
