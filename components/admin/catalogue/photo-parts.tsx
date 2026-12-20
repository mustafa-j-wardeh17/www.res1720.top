"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useStyleVars } from "@/lib/hooks/use-style-vars";
import { IMAGE_TYPES, MAX_IMAGE_MB } from "@/lib/upload-rules";
import { cn, formatNumber } from "@/lib/utils";
import { ImageIcon } from "@/components/ui/icons";
import type { Sending } from "./use-uploads";

/** Click it, tab to it, or drop files on it. */
export function DropZone({
  multiple,
  describedBy,
  onFiles,
  className,
  children,
}: {
  multiple?: boolean;
  describedBy?: string;
  onFiles: (files: File[]) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [over, setOver] = useState(false);

  return (
    <label
      onDragOver={(event) => {
        // A photo being re-ordered is dragged too, and is none of ours.
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOver(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const files = [...event.dataTransfer.files];
        if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1));
      }}
      className={cn(
        "grid cursor-pointer place-items-center rounded-[18px] border-[3px] border-dashed border-ox p-3 text-center text-ox transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-red hover:bg-yolk",
        over ? "bg-yolk" : "bg-white",
        className,
      )}
    >
      <input
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple={multiple}
        aria-describedby={describedBy}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // So that choosing the same file again counts as a change.
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
        className="sr-only"
      />
      {children}
    </label>
  );
}

/** The invitation inside an empty drop zone. */
export function DropPrompt({ title }: { title: string }) {
  const t = useTranslations("admin.photos");
  const locale = useLocale();
  return (
    <span>
      <ImageIcon className="mx-auto size-[34px] opacity-60" />
      <span className="mt-3 block text-[12px] font-extrabold tracking-[0.14em]">
        {title}
      </span>
      <span className="mt-1.5 block text-[11.5px] leading-normal font-semibold text-body">
        {t("formats", { mb: formatNumber(MAX_IMAGE_MB, locale) })}
      </span>
    </span>
  );
}

/**
 * A photo in the form. One that was only just chosen exists in this browser
 * alone, where the image optimizer cannot reach it.
 */
export function FormPhoto({
  src,
  alt = "",
  className,
}: {
  src: string;
  alt?: string;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={320}
      height={320}
      unoptimized={src.startsWith("blob:")}
      // Dragging is for the tile around it.
      draggable={false}
      className={cn("size-full object-contain", className)}
    />
  );
}

/**
 * A photo on its way up, dimmed behind its progress. Once every byte is there
 * the server still re-draws it, which takes a few seconds for a big one: the
 * full bar then keeps moving and says so, rather than sitting there.
 */
export function SendingPhoto({ photo }: { photo: Sending }) {
  const t = useTranslations("admin.photos");
  const bar = useStyleVars<HTMLSpanElement>({ "--sf-w": `${photo.percent}%` });
  const optimizing = photo.percent >= 100;
  return (
    <div className="relative size-full">
      <FormPhoto src={photo.src} className="opacity-35" />
      <div
        role="progressbar"
        aria-label={t(optimizing ? "optimizing" : "sending")}
        aria-valuenow={optimizing ? undefined : photo.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="absolute inset-x-3 bottom-3"
      >
        {optimizing && (
          <span className="mb-1 block text-center text-[10.5px] font-extrabold tracking-[0.12em] text-ox">
            {t("optimizing")}
          </span>
        )}
        <span
          className={cn(
            "meter-track block h-2.5 overflow-hidden rounded-full border-2 border-ox bg-white",
            optimizing && "meter-busy",
          )}
        >
          <span ref={bar} className="bg-red" />
        </span>
      </div>
    </div>
  );
}
