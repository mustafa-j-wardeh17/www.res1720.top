"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import type { Photo } from "@/lib/schemas/catalogue";
import { FieldError } from "@/components/ui/field";
import { TrashIcon } from "@/components/ui/icons";
import { DropPrompt, DropZone, FormPhoto, SendingPhoto } from "./photo-parts";
import { useUploads } from "./use-uploads";

/** The one photo of a category: choose, replace or take away. */
export function CategoryPhoto({
  value,
  onChange,
}: {
  value: Photo | null;
  onChange: (photo: Photo | null) => void;
}) {
  const t = useTranslations("admin.photos");
  const errorId = useId();
  const { upload, sending, problem } = useUploads(onChange);
  const busy = sending[0];

  return (
    <div className="grid gap-3">
      {busy || value ? (
        <div className="aspect-square overflow-hidden rounded-[20px] border-4 border-ox bg-white">
          {busy ? (
            <SendingPhoto photo={busy} />
          ) : (
            value && <FormPhoto src={value.src} className="p-2" />
          )}
        </div>
      ) : (
        <DropZone
          describedBy={errorId}
          onFiles={upload}
          className="aspect-square rounded-[20px] border-4"
        >
          <DropPrompt title={t("addOne")} />
        </DropZone>
      )}

      {value && !busy && (
        <div className="flex gap-2">
          <DropZone
            describedBy={errorId}
            onFiles={upload}
            className="flex-1 rounded-full border-solid bg-yolk px-4 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.12em] hover:bg-ox hover:text-yolk"
          >
            {t("replace")}
          </DropZone>
          <button
            type="button"
            onClick={() => onChange(null)}
            title={t("removeOne")}
            aria-label={t("removeOne")}
            className="icon-btn size-auto w-11 rounded-full border-[3px] bg-red text-white hover:bg-ox"
          >
            <TrashIcon className="size-4" />
          </button>
        </div>
      )}
      <FieldError id={errorId} message={problem} />
    </div>
  );
}
