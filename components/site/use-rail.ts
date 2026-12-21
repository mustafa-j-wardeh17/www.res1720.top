"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * The working parts of a scroll-snap rail (components/site/carousel.tsx and
 * product-photos.tsx): where it can stop, which stop it is at, and how to move
 * it — by stop, by arrow, and by dragging with a mouse.
 *
 * Positions are measured as distances from the rail's *start* edge, so the
 * same numbers work in both directions: in RTL the browser counts
 * `scrollLeft` from 0 down into negatives, and `go` hands it the sign back.
 */
export function useRail(
  track: RefObject<HTMLElement | null>,
  rtl: boolean,
  rewind = false,
  /** Stop a page at a time: as many cards as the rail shows (`--spv`). */
  paged = false,
) {
  const [stops, setStops] = useState(1);
  const [active, setActive] = useState(0);

  // The direction and the rewind rule can change; the functions below are made
  // once and read them from here when they run.
  const options = useRef({ rtl, rewind });
  useEffect(() => {
    options.current = { rtl, rewind };
  }, [rtl, rewind]);

  const [api] = useState(() => {
    let positions = [0];
    let current = 0;

    const nearest = (x: number) => {
      let best = 0;
      positions.forEach((p, i) => {
        if (Math.abs(p - x) < Math.abs(positions[best] - x)) best = i;
      });
      return best;
    };

    const settle = (i: number) => {
      if (i === current) return;
      current = i;
      setActive(i);
    };

    const measure = () => {
      const el = track.current;
      if (!el) return;
      // Snap to where the padding ends: the column's edge (see `.sf-track`).
      const padding = getComputedStyle(el).paddingInlineStart;
      if (el.style.scrollPaddingInline !== padding) el.style.scrollPaddingInline = padding;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) {
        positions = [0];
      } else {
        const { rtl } = options.current;
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const pad = parseFloat(rtl ? style.scrollPaddingRight : style.scrollPaddingLeft) || 0;
        const scrolled = Math.abs(el.scrollLeft);
        const list: number[] = [];
        let stopsAt = Array.from(el.children);
        if (paged) {
          // A page is the cards in view. The last page ends on the last card,
          // so it may repeat a few, but every page starts on a whole card.
          const per = Math.max(1, Math.round(parseFloat(style.getPropertyValue("--spv")) || 1));
          const last = Math.max(0, stopsAt.length - per);
          const starts = new Set<number>();
          for (let i = 0; i < stopsAt.length; i += per) starts.add(Math.min(i, last));
          stopsAt.forEach((slide, i) => slide.toggleAttribute("data-snap", starts.has(i)));
          el.toggleAttribute("data-paged", true);
          stopsAt = stopsAt.filter((_, i) => starts.has(i));
        }
        for (const slide of stopsAt) {
          const r = slide.getBoundingClientRect();
          const fromStart = rtl ? box.right - r.right : r.left - box.left;
          const at = Math.min(max, Math.max(0, fromStart + scrolled - pad));
          if (!list.some((p) => Math.abs(p - at) < 2)) list.push(at);
        }
        list.sort((x, y) => x - y);
        if (max - list[list.length - 1] > 2) list.push(max);
        positions = list;
      }
      setStops(positions.length);
      settle(nearest(Math.abs(el.scrollLeft)));
    };

    const go = (index: number) => {
      const el = track.current;
      if (!el) return;
      const i = Math.max(0, Math.min(positions.length - 1, index));
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({
        left: (options.current.rtl ? -1 : 1) * positions[i],
        behavior: smooth ? "smooth" : "auto",
      });
      settle(i);
    };

    const step = (by: number) => {
      let next = current + by;
      if (options.current.rewind) next = (next + positions.length) % positions.length;
      go(next);
    };

    /** While scrolling: which stop is nearest now. */
    const follow = () => {
      const el = track.current;
      if (el) settle(nearest(Math.abs(el.scrollLeft)));
    };

    return { measure, go, step, nearest, follow };
  });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          api.follow();
        });
      }
    };
    const resize = new ResizeObserver(api.measure);
    resize.observe(el);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      el.removeEventListener("scroll", onScroll);
    };
  }, [track, api, rtl]);

  const { go, step, nearest, measure } = api;

  /* ── Dragging with a mouse ───────────────────────────────────────────────
     Fingers and trackpads already scroll a rail natively; a mouse cannot, so
     it gets the grab-and-throw it had with Swiper. A drag that moved is not a
     click on the card under it. */
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  const dragHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const el = track.current;
      if (!el || e.pointerType !== "mouse" || e.button !== 0) return;
      drag.current = { x: e.clientX, left: el.scrollLeft, moved: false };
      const move = (ev: PointerEvent) => {
        const d = drag.current;
        if (!d) return;
        const dx = ev.clientX - d.x;
        if (!d.moved && Math.abs(dx) < 5) return;
        if (!d.moved) {
          d.moved = true;
          el.dataset.dragging = "";
        }
        el.scrollLeft = d.left - dx;
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        const d = drag.current;
        if (d?.moved) {
          delete el.dataset.dragging;
          go(nearest(Math.abs(el.scrollLeft)));
          // The click that ends this drag lands after `pointerup`.
          setTimeout(() => {
            drag.current = null;
          }, 0);
        } else {
          drag.current = null;
        }
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (drag.current?.moved) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    onDragStart: (e: React.DragEvent) => e.preventDefault(),
  };

  return { stops, active, go, step, measure, dragHandlers };
}
