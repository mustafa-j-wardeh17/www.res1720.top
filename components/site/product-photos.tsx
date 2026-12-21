"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { isRtl } from "@/i18n/routing";
import { cn, formatNumber, initials } from "@/lib/utils";
import { ChevronIcon } from "@/components/ui/icons";
import { useUi } from "@/lib/store/ui";
import { LazyImage } from "./lazy-image";
import { useRail } from "./use-rail";

interface PhotosProps {
  /** The default photo first. */
  images: string[];
  /** The product's name. */
  name: string;
  sizes: string;
  /** Which way the card reads, where that is not the page's own direction. */
  dir?: "ltr" | "rtl";
  /** Fetch at once, not on approach: the product sheet, already in view. */
  eager?: boolean;
}

/**
 * The picture on a product card.
 *
 * One photo is just a photo. With more, the frame becomes a small scroll-snap
 * rail: swipe on a phone, arrows on hover or keyboard focus, and dots that say
 * how many there are. The default photo is the one it opens on, and the only one that is
 * downloaded until somebody reaches for the others.
 */
export function ProductPhotos({
  className,
  open,
  ...props
}: PhotosProps & {
  className?: string;
  /** A product id: a tap on the photo opens its sheet. The arrows and dots
      still turn the photos, and a swipe is not a tap (use-rail.ts). */
  open?: string;
}) {
  const { images, name } = props;
  const openProduct = useUi((s) => s.openProduct);
  return (
    <div
      onClick={
        open
          ? (e) => {
              if (!(e.target as HTMLElement).closest("button")) openProduct(open);
            }
          : undefined
      }
      className={cn(
        open && "z-[2] cursor-pointer",
        "relative grid flex-none place-items-center overflow-hidden rounded-[22px] border-4 border-ox",
        images.length > 0 ? "bg-white" : "bg-amber",
        className,
      )}
    >
      {images.length === 0 ? (
        <span className="display p-2.5 text-center text-[clamp(40px,7vw,72px)] leading-none text-ox opacity-85">
          {initials(name)}
        </span>
      ) : images.length === 1 ? (
        <Photo src={images[0]} alt={name} sizes={props.sizes} eager={props.eager} />
      ) : (
        // Other photos, or the other direction: start over.
        <Gallery key={`${props.dir} ${images.join(" ")}`} {...props} />
      )}
    </div>
  );
}

function Photo({
  src,
  alt,
  sizes,
  eager,
}: {
  src: string;
  alt: string;
  sizes: string;
  eager?: boolean;
}) {
  return (
    <LazyImage
      src={src}
      alt={alt}
      width={420}
      height={365}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      // The console's preview shows photos that are not on the server yet.
      unoptimized={src.startsWith("blob:")}
      draggable={false}
      frameClassName="size-full"
      className="size-full object-contain transition-transform duration-[450ms] hover:scale-[1.08] hover:-rotate-2"
    />
  );
}

function Gallery({ images, name, sizes, dir, eager }: PhotosProps) {
  const t = useTranslations("menu");
  const tc = useTranslations("common");
  const locale = useLocale();
  const rtl = dir ? dir === "rtl" : isRtl(locale);

  const track = useRef<HTMLDivElement>(null);
  // Rewinds: past the last photo comes the first again.
  const { active, go, step, dragHandlers } = useRail(track, rtl, true);
  const [reached, setReached] = useState(Boolean(eager));

  // The arrows point left and right whatever the language; what is mirrored is
  // which of them means "next".
  const arrows = [
    { side: "left", next: rtl },
    { side: "right", next: !rtl },
  ] as const;

  return (
    <div
      className="sf-photos"
      onPointerEnter={() => setReached(true)}
      onFocus={() => setReached(true)}
    >
      {/* A rail inside a rail on the home page: a swipe on the photo turns
          the photo, not the shelf (`overscroll-behavior` in globals.css). */}
      <div
        ref={track}
        dir={rtl ? "rtl" : "ltr"}
        className="sf-photos-track"
        {...dragHandlers}
      >
        {images.map((src, i) => (
          <div key={src} className="sf-photos-slide" aria-hidden={i !== active}>
            <Photo
              src={src}
              alt={
                i === 0
                  ? name
                  : t("photoOf", {
                      name,
                      n: formatNumber(i + 1, locale),
                      total: formatNumber(images.length, locale),
                    })
              }
              sizes={sizes}
              eager={reached}
            />
          </div>
        ))}
      </div>

      {arrows.map(({ side, next }) => (
        <button
          key={side}
          type="button"
          aria-label={`${tc(next ? "next" : "prev")} — ${name}`}
          onClick={() => {
            setReached(true);
            step(next ? 1 : -1);
          }}
          className={cn(
            "sf-photos-nav",
            side === "left" ? "left-2" : "right-2",
          )}
        >
          <ChevronIcon
            className={cn(
              "size-3.5",
              side === "left" ? "rotate-90" : "-rotate-90",
            )}
          />
        </button>
      ))}

      <div dir={rtl ? "rtl" : "ltr"} className="sf-photos-dots">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            aria-label={`${tc("goToSlide", { n: formatNumber(i + 1, locale) })} — ${name}`}
            aria-current={i === active}
            onClick={() => {
              setReached(true);
              go(i);
            }}
            className="sf-photos-dot"
          >
            <span />
          </button>
        ))}
      </div>
    </div>
  );
}
