"use client";

import { useId } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import type { BadgeChoice } from "@/lib/data/catalogue";
import type { ProductValues } from "@/lib/schemas/catalogue";
import { cn } from "@/lib/utils";
import { FieldError } from "@/components/ui/field";
import { CheckIcon, PlusIcon, SettingsIcon } from "@/components/ui/icons";
import { useCan } from "@/components/admin/current-user";
import { BadgeChip } from "./badge-chip";
import { CARD, HEADING } from "./form-parts";

/**
 * One of the choices: a radio drawn as the chip itself. The others step back
 * a little, so the one that is on reads at a glance in any colour.
 */
const OPTION =
  "group relative flex cursor-pointer items-center rounded-full p-[3px] opacity-55 outline-offset-2 transition-[opacity,background-color] hover:opacity-100 has-checked:bg-ox has-checked:opacity-100 has-focus-visible:opacity-100 has-focus-visible:outline-3 has-focus-visible:outline-red";

/**
 * The product's badge: one of the shop's badges, or none. The badges are
 * looked after in the badge manager, which "Manage" and "New badge" open.
 */
export function BadgePicker({
  badges,
  error,
  onManage,
  onCreate,
}: {
  badges: BadgeChoice[];
  error?: string;
  onManage: () => void;
  onCreate: () => void;
}) {
  const t = useTranslations("admin.badges");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const id = useId();
  const canAdd = useCan()("products", "write");

  const { control, setValue } = useFormContext<ProductValues>();
  const value = useWatch({ control, name: "badge" });
  const pick = (next: string) =>
    setValue("badge", next, { shouldDirty: true, shouldValidate: true });

  return (
    <section className={cn(CARD, "grid gap-3")}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={`${id}-t`} className={HEADING}>
          {t("t")}
        </h2>
        <button
          type="button"
          onClick={onManage}
          aria-haspopup="dialog"
          className="flex items-center gap-1.5 rounded-full border-[2.5px] border-ox bg-cream px-3 pt-[7px] pb-[5px] text-[10.5px] font-extrabold tracking-[0.12em] text-ox transition-colors hover:bg-yolk"
        >
          <SettingsIcon className="size-3.5" />
          {t("manage")}
        </button>
      </div>
      <p
        id={`${id}-d`}
        className="-mt-1 text-[13px] leading-normal font-semibold text-body"
      >
        {t("sub")}
      </p>

      <div
        role="radiogroup"
        aria-labelledby={`${id}-t`}
        aria-describedby={error ? `${id}-d ${id}-e` : `${id}-d`}
        aria-invalid={Boolean(error)}
        className="flex flex-wrap items-center gap-1.5"
      >
        <label className={OPTION}>
          <input
            type="radio"
            name={id}
            value=""
            checked={value === ""}
            onChange={() => pick("")}
            className="sr-only"
          />
          <span className="flex items-center gap-1 rounded-full border-[3px] border-dashed border-ox/50 bg-white px-3 pt-[5px] pb-[3px] text-[11px] font-extrabold tracking-[0.14em] text-mut group-has-checked:border-solid group-has-checked:border-ox group-has-checked:text-ox">
            <CheckIcon className="hidden size-3 group-has-checked:inline" />
            {t("none")}
          </span>
        </label>

        {badges.map((badge) => (
          <label key={badge.id} className={OPTION}>
            <input
              type="radio"
              name={id}
              value={badge.id}
              checked={value === String(badge.id)}
              onChange={() => pick(String(badge.id))}
              className="sr-only"
            />
            <BadgeChip name={badge.name[lang]} tone={badge.tone} />
            {/* The chip truncates its own text, so the tick rides beside it. */}
            <span className="absolute -top-1 -end-1 hidden size-[18px] place-items-center rounded-full border-2 border-ox bg-grass text-ox group-has-checked:grid">
              <CheckIcon className="size-2.5" />
            </span>
          </label>
        ))}

        {canAdd && (
          <button
            type="button"
            onClick={onCreate}
            aria-haspopup="dialog"
            className="m-[3px] flex items-center gap-1 rounded-full border-[3px] border-dashed border-ox bg-cream px-3 pt-[5px] pb-[3px] text-[11px] font-extrabold tracking-[0.14em] text-ox transition-colors hover:border-solid hover:bg-yolk"
          >
            <PlusIcon className="size-3" />
            {t("add")}
          </button>
        )}
      </div>
      <FieldError id={`${id}-e`} message={error} />
    </section>
  );
}
