"use client";

import { useEffect, useRef } from "react";
import { setStyleVars } from "@/lib/hooks/use-style-vars";

/**
 * The hairline gradient bar across the top of every page.
 *
 * Runs outside React: the scroll handler writes `--sf-progress` straight onto
 * the node, so a page-long scroll costs zero renders.
 */
export function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const progress =
        scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
      setStyleVars(barRef.current, { "--sf-progress": progress.toFixed(4) });
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="fixed inset-x-0 top-0 z-[9997] h-[6px] bg-ox/12"
    >
      <div ref={barRef} className="bar-progress" />
    </div>
  );
}
