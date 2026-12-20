"use client";

import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import type { ProductValues } from "@/lib/schemas/catalogue";
import { cn, formatNumber, localizeDigits, money } from "@/lib/utils";
import { FieldError } from "@/components/ui/field";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import { CopyInput, MoneyInput, Pair } from "./form-parts";
import { typedNumber } from "./typed-number";

const MAX_GROUPS = 6;
const MAX_OPTIONS = 12;

const blankOption = (locale: string, isDefault: boolean) => ({
  id: null,
  nameEn: "",
  nameAr: "",
  priceDelta: localizeDigits("0", locale),
  isDefault,
});

const blankGroup = (locale: string) => ({
  id: null,
  nameEn: "",
  nameAr: "",
  options: [blankOption(locale, true), blankOption(locale, false)],
});

const ADD =
  "flex items-center justify-center gap-2 rounded-[18px] border-[3px] border-dashed border-ox px-4 pt-3.5 pb-2.5 text-[12px] font-extrabold tracking-[0.14em] text-ox transition-colors hover:bg-yolk";

/**
 * The questions a customer answers before adding the product — how much meat,
 * which bun. Each has two or more answers, one of them already picked, and an
 * answer can move the price up or down.
 */
export function OptionsEditor() {
  const t = useTranslations("admin.options");
  const locale = useLocale();
  const { control } = useFormContext<ProductValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: "optionGroups",
    // Rows carry their own database `id`; leave it alone.
    keyName: "key",
  });

  return (
    <div className="grid gap-3.5">
      {fields.map((group, i) => (
        <OptionGroup key={group.key} index={i} onRemove={() => remove(i)} />
      ))}
      {fields.length < MAX_GROUPS && (
        <button
          type="button"
          onClick={() => append(blankGroup(locale))}
          className={ADD}
        >
          <PlusIcon className="size-4" />
          {t("addGroup")}
        </button>
      )}
    </div>
  );
}

function OptionGroup({
  index,
  onRemove,
}: {
  index: number;
  onRemove: () => void;
}) {
  const t = useTranslations("admin.options");
  const locale = useLocale();
  const base = `optionGroups.${index}` as const;
  const { control, register, getValues, setValue, formState } =
    useFormContext<ProductValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: `${base}.options`,
    keyName: "key",
  });
  const options = useWatch({ control, name: `${base}.options` });
  const price = typedNumber(useWatch({ control, name: "price" }));
  const errors = formState.errors.optionGroups?.[index];

  const makeDefault = (chosen: number) =>
    getValues(`${base}.options`).forEach((_, i) =>
      setValue(`${base}.options.${i}.isDefault`, i === chosen, {
        shouldDirty: true,
      }),
    );

  const take = (i: number) => {
    const wasDefault = getValues(`${base}.options.${i}.isDefault`);
    remove(i);
    if (wasDefault) makeDefault(0);
  };

  const groupName = t("group", { n: formatNumber(index + 1, locale) });

  return (
    <div
      role="group"
      aria-label={groupName}
      className="grid min-w-0 gap-3.5 rounded-[20px] border-[3px] border-ox bg-cream p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="display text-[20px] leading-none text-red">
          {groupName}
        </h3>
        <RemoveButton
          label={t("remove", { item: groupName })}
          onClick={onRemove}
        />
      </div>

      <Pair>
        <CopyInput
          lang="en"
          label={t("question")}
          placeholder={t("questionPhEn")}
          error={errors?.nameEn?.message}
          registration={register(`${base}.nameEn`)}
        />
        <CopyInput
          lang="ar"
          label={t("question")}
          placeholder={t("questionPhAr")}
          error={errors?.nameAr?.message}
          registration={register(`${base}.nameAr`)}
        />
      </Pair>

      <ol className="grid gap-2.5">
        {fields.map((option, i) => {
          const row = options[i];
          const name = t("option", { n: formatNumber(i + 1, locale) });
          const delta = typedNumber(row?.priceDelta);
          return (
            <li
              key={option.key}
              className="grid gap-3 rounded-[16px] border-[2.5px] border-ox/30 bg-cream2 p-3"
            >
              <div className="flex items-center gap-2">
                <span className="me-auto text-[12px] font-extrabold tracking-[0.1em] text-ox">
                  {name}
                </span>
                <button
                  type="button"
                  aria-pressed={Boolean(row?.isDefault)}
                  onClick={() => makeDefault(i)}
                  className={cn(
                    "rounded-full border-[2.5px] border-ox px-3 pt-1.5 pb-1 text-[10.5px] font-extrabold tracking-[0.08em] text-ox transition-colors",
                    row?.isDefault ? "bg-yolk" : "bg-white hover:bg-cream",
                  )}
                >
                  {t(row?.isDefault ? "picked" : "pick")}
                </button>
                {fields.length > 2 && (
                  <RemoveButton
                    label={t("remove", { item: name })}
                    onClick={() => take(i)}
                  />
                )}
              </div>
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr))]">
                <CopyInput
                  lang="en"
                  label={t("name")}
                  placeholder={t("namePhEn")}
                  error={errors?.options?.[i]?.nameEn?.message}
                  registration={register(`${base}.options.${i}.nameEn`)}
                />
                <CopyInput
                  lang="ar"
                  label={t("name")}
                  placeholder={t("namePhAr")}
                  error={errors?.options?.[i]?.nameAr?.message}
                  registration={register(`${base}.options.${i}.nameAr`)}
                />
                <MoneyInput
                  signed
                  label={t("delta")}
                  hint={
                    price !== null &&
                    delta !== null &&
                    t("becomes", { price: money(price + delta, locale) })
                  }
                  error={errors?.options?.[i]?.priceDelta?.message}
                  registration={register(`${base}.options.${i}.priceDelta`)}
                />
              </div>
            </li>
          );
        })}
      </ol>

      <FieldError
        message={errors?.options?.root?.message ?? errors?.options?.message}
      />
      {fields.length < MAX_OPTIONS && (
        <button
          type="button"
          onClick={() => append(blankOption(locale, false))}
          className={cn(ADD, "border-[2.5px] pt-2.5 pb-1.5 text-[11px]")}
        >
          <PlusIcon className="size-3.5" />
          {t("addOption")}
        </button>
      )}
    </div>
  );
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="icon-btn bg-red text-white hover:bg-ox"
    >
      <TrashIcon className="size-[15px]" />
    </button>
  );
}
