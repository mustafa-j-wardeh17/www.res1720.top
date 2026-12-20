"use client";

import { useCallback, useState } from "react";
import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";
import { ImageIcon } from "@/components/ui/icons";

/**
 * - `ssr`: as the server sent it, before the page runs. The loader shows behind
 *   the picture, and a picture that has already arrived simply covers it.
 * - `loading`: the page is running and the picture is still on its way.
 * - `arrived`: it landed while somebody was watching, so it fades in.
 * - `loaded`: it was already there; the loader just goes.
 * - `failed`: it could not be fetched.
 */
type Stage = "ssr" | "loading" | "arrived" | "loaded" | "failed";

interface LazyImageProps extends ImageProps {
  /** Sizes and places the frame; `className` still styles the picture. */
  frameClassName?: string;
  /** A spinner over the shimmer; off for pictures too small to carry one. */
  spinner?: boolean;
}

/**
 * A storefront photo: fetched only when it is about to scroll into view (the
 * `next/image` default), with a loader in its place until it lands, a fade as
 * it does, and a quiet mark instead of a broken-image icon if it never does.
 *
 * The frame is what holds the loader, so it takes the layout the picture used
 * to have: give it the sizing classes and keep the look on `className`. See
 * the LOADING block of app/globals.css.
 */
export function LazyImage(props: LazyImageProps) {
  // A new picture is a new frame, starting from the beginning.
  return <Frame key={srcKey(props.src)} {...props} />;
}

function Frame({
  frameClassName,
  spinner = true,
  alt,
  className,
  onLoad,
  onError,
  ...props
}: LazyImageProps) {
  const [stage, setStage] = useState<Stage>("ssr");

  // Runs as the picture is attached, before anything is painted: only now can
  // anyone tell whether it is already there.
  const settle = useCallback((img: HTMLImageElement | null) => {
    if (!img) return;
    setStage((now) =>
      now !== "ssr"
        ? now
        : !img.complete
          ? "loading"
          : img.naturalWidth > 0
            ? "loaded"
            : "failed",
    );
  }, []);

  return (
    // MotionProvider sets `data-anim` on this frame from outside React, and in
    // dev it can do so before this part of the page has hydrated.
    <span
      suppressHydrationWarning
      data-state={stage}
      className={cn(
        "lazy-frame",
        spinner && "lazy-spin",
        frameClassName,
      )}
    >
      <Image
        {...props}
        alt={alt}
        ref={settle}
        className={className}
        onLoad={(event) => {
          // A picture that failed before the page ran is reported as loaded.
          const ok = event.currentTarget.naturalWidth > 0;
          setStage((now) =>
            !ok ? "failed" : now === "loading" ? "arrived" : "loaded",
          );
          onLoad?.(event);
        }}
        onError={(event) => {
          setStage("failed");
          onError?.(event);
        }}
      />
      {stage === "failed" && <ImageIcon aria-hidden className="lazy-failed" />}
    </span>
  );
}

function srcKey(src: ImageProps["src"]) {
  if (typeof src === "string") return src;
  return "default" in src ? src.default.src : src.src;
}
