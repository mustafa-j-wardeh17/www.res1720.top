"use client";

import { useId, useState } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import type { ProductValues } from "@/lib/schemas/catalogue";
import { MAX_PRODUCT_PHOTOS } from "@/lib/upload-rules";
import { cn, formatNumber } from "@/lib/utils";
import { FieldError } from "@/components/ui/field";
import {
  ArrowIcon,
  BackIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
} from "@/components/ui/icons";
import { DropPrompt, DropZone, FormPhoto, SendingPhoto } from "./photo-parts";
import { useUploads } from "./use-uploads";

const GRID =
  "grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(168px,100%),1fr))]";

/**
 * A product's photos: add several at once, put them in order, and pick the one
 * the menu card opens on. Order changes by dragging or with the arrows, which
 * also work on a phone and from the keyboard.
 */
export function ProductPhotosField({ error }: { error?: string }) {
  const t = useTranslations("admin.photos");
  const tv = useTranslations("admin.validation");
  const locale = useLocale();
  const errorId = useId();
  const { control, getValues, setValue } = useFormContext<ProductValues>();
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "images",
    keyName: "key",
  });
  const images = useWatch({ control, name: "images" });
  const [dragged, setDragged] = useState<number | null>(null);

  const { upload, sending, problem, setProblem } = useUploads((photo) =>
    append(
      // The first photo is the default until told otherwise.
      { ...photo, isDefault: getValues("images").length === 0 },
      { shouldFocus: false },
    ),
  );

  const room = MAX_PRODUCT_PHOTOS - fields.length - sending.length;
  const choose = (files: File[]) => {
    void upload(files.slice(0, room));
    if (files.length > room) setProblem(tv("photosMax"));
  };

  const makeDefault = (chosen: number) =>
    getValues("images").forEach((_, i) =>
      setValue(`images.${i}.isDefault`, i === chosen, { shouldDirty: true }),
    );

  const take = (index: number) => {
    const wasDefault = getValues(`images.${index}.isDefault`);
    remove(index);
    if (wasDefault && getValues("images").length > 0) makeDefault(0);
  };

  const empty = fields.length === 0 && sending.length === 0;

  return (
    <div id="photos" className="grid gap-3">
      {empty ? (
        <DropZone
          multiple
          describedBy={errorId}
          onFiles={choose}
          className={cn(
            "min-h-[190px] rounded-[20px] border-4",
            error && "border-red",
          )}
        >
          <DropPrompt title={t("addMany")} />
        </DropZone>
      ) : (
        <ol className={GRID}>
          {fields.map((photo, i) => {
            const isDefault = images[i]?.isDefault;
            const label = t("item", { n: formatNumber(i + 1, locale) });
            return (
              <li
                key={photo.key}
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", label);
                  setDragged(i);
                }}
                onDragEnd={() => setDragged(null)}
                onDragOver={(event) => {
                  if (dragged !== null) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (dragged === null) return;
                  event.preventDefault();
                  if (dragged !== i) move(dragged, i);
                  setDragged(null);
                }}
                className={cn(
                  "grid cursor-grab gap-2 rounded-[20px] border-[3px] border-ox p-2 transition-opacity",
                  isDefault ? "bg-yolk" : "bg-cream",
                  dragged === i && "opacity-40",
                )}
              >
                <div className="relative aspect-[1.15] overflow-hidden rounded-[13px] border-[2.5px] border-ox bg-white">
                  <FormPhoto src={photo.src} alt={label} />
                  {isDefault && (
                    <span className="absolute start-1.5 top-1.5 flex items-center gap-1 rounded-full border-2 border-ox bg-ox px-2 pt-[3px] pb-px text-[9.5px] font-extrabold tracking-[0.1em] text-yolk">
                      <StarIcon className="size-[11px] fill-current" />
                      {t("default")}
                    </span>
                  )}
                </div>
                <div className="flex justify-between gap-1">
                  <TileButton
                    label={t("makeDefault", { item: label })}
                    pressed={isDefault}
                    onClick={() => makeDefault(i)}
                  >
                    <StarIcon className={cn(isDefault && "fill-current")} />
                  </TileButton>
                  <TileButton
                    label={t("earlier", { item: label })}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    <BackIcon className="size-[15px] rtl:-scale-x-100" />
                  </TileButton>
                  <TileButton
                    label={t("later", { item: label })}
                    disabled={i === fields.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowIcon className="size-[15px] rtl:-scale-x-100" />
                  </TileButton>
                  <TileButton
                    label={t("remove", { item: label })}
                    className="bg-red text-white enabled:hover:bg-ox"
                    onClick={() => take(i)}
                  >
                    <TrashIcon />
                  </TileButton>
                </div>
              </li>
            );
          })}

          {sending.map((photo) => (
            <li
              key={photo.src}
              className="min-h-[170px] overflow-hidden rounded-[20px] border-[3px] border-dashed border-ox bg-white"
            >
              <SendingPhoto photo={photo} />
            </li>
          ))}

          {room > 0 && (
            <li className="grid">
              <DropZone
                multiple
                describedBy={errorId}
                onFiles={choose}
                className="min-h-[120px] rounded-[20px]"
              >
                <span className="text-[11.5px] font-extrabold tracking-[0.12em]">
                  <PlusIcon className="mx-auto mb-2 size-5" />
                  {t("addMore")}
                </span>
              </DropZone>
            </li>
          )}
        </ol>
      )}
      <FieldError id={errorId} message={problem ?? error} />
    </div>
  );
}

function TileButton({
  label,
  pressed,
  disabled,
  className,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  className?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "icon-btn bg-white text-ox enabled:hover:bg-ox enabled:hover:text-yolk disabled:cursor-default disabled:opacity-35",
        className,
      )}
    >
      {children}
    </button>
  );
}
