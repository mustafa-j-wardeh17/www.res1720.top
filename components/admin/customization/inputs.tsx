"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { get, useFormContext, useFormState, useWatch } from "react-hook-form";
import { ContentIcon as Icons, WeekDay } from "@/lib/generated/prisma/enums";
import type { ContentIcon as IconName } from "@/lib/generated/prisma/enums";
import { OWN_CONTACTS, PAGE_PATHS, type LeafDef } from "@/lib/page-settings";
import type { Photo } from "@/lib/schemas/catalogue";
import { MAX_IMAGE_MB } from "@/lib/upload-rules";
import { cn, formatNumber, localizeDigits, weekDayName } from "@/lib/utils";
import { Field, FieldError } from "@/components/ui/field";
import { ContentIcon } from "@/components/ui/content-icon";
import { ChevronIcon } from "@/components/ui/icons";
import { MoneyInput } from "@/components/admin/catalogue/form-parts";
import {
  DropPrompt,
  DropZone,
  FormPhoto,
  SendingPhoto,
} from "@/components/admin/catalogue/photo-parts";
import { LangTag } from "@/components/admin/ui";
import { useAccess } from "./access";
import { useEditor } from "./editor";

/** The inputs that hold one value, or one pair. `base` is the record's path. */
type InputProps<K extends LeafDef["kind"]> = {
  field: Extract<LeafDef, { kind: K }>;
  base: string;
};

/**
 * A value that is not typed into a text box. Read and written through the form
 * rather than registered, because the same switch can be on screen twice.
 */
export function useValue<T>(name: string): [T, (value: T) => void] {
  const { setValue, getFieldState } = useFormContext();
  const value = useWatch({ name }) as T;
  return [
    value,
    (next) =>
      setValue(name, next, {
        shouldDirty: true,
        shouldValidate: Boolean(getFieldState(name).error),
      }),
  ];
}

function useError(name: string): string | undefined {
  const { errors } = useFormState({ name });
  return get(errors, name)?.message;
}

/** Marks an input, so that the page can find the one to correct. */
function Slot({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div data-field={name} className="grid min-w-0 grid-cols-1 content-start">
      {children}
    </div>
  );
}

/* ── Text ────────────────────────────────────────────────────────────────── */

const LANGS = [
  { lang: "en", suffix: "En", dir: "ltr" },
  { lang: "ar", suffix: "Ar", dir: "rtl" },
] as const;

/** The same words in both languages, side by side. */
export function CopyField({
  field,
  base,
  compact,
}: InputProps<"copy"> & {
  /** Names the input in a list of one-liners, where a label is too much. */
  compact?: string;
}) {
  const t = useTranslations("admin.cust");
  const { register } = useFormContext();
  const names = LANGS.map(({ suffix }) => `${base}.${field.name}${suffix}`);
  const { errors } = useFormState({ name: names });

  return (
    <div className="grid min-w-0 gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))]">
      {LANGS.map(({ lang, dir }, i) => {
        const other = names[1 - i];
        return (
          <Slot key={lang} name={names[i]}>
            <Field
              labelClassName={compact && "sr-only"}
              label={
                <span className="flex items-center gap-2">
                  <LangTag lang={lang} />
                  {compact ?? t(`f.${field.label}`)}
                  {field.optional && (
                    <span className="font-bold tracking-normal text-mut normal-case">
                      {t("optional")}
                    </span>
                  )}
                </span>
              }
              hint={field.hint && t(`f.${field.hint}`)}
              error={get(errors, names[i])?.message}
            >
              {(props) => {
                const control = {
                  ...props,
                  ...register(names[i], {
                    // "Both or neither" may be settled from the other side.
                    deps: get(errors, other) ? [other] : [],
                  }),
                  dir,
                  lang,
                };
                return field.long ? (
                  <textarea
                    {...control}
                    rows={field.max > 1000 ? 5 : 3}
                    className={cn(props.className, "field-admin field-area")}
                  />
                ) : (
                  <input
                    {...control}
                    className={cn(props.className, "field-admin")}
                  />
                );
              }}
            </Field>
          </Slot>
        );
      })}
    </div>
  );
}

/** One box for something that reads left to right in any language. */
function LatinInput({
  name,
  label,
  hint,
  className,
  ...input
}: {
  name: string;
  label: string;
  hint?: string;
} & React.ComponentProps<"input">) {
  const { register } = useFormContext();
  const error = useError(name);
  return (
    <Slot name={name}>
      <Field label={label} hint={hint} error={error}>
        {(props) => (
          <input
            {...props}
            {...register(name)}
            {...input}
            dir="ltr"
            className={cn(props.className, "field-admin text-start", className)}
          />
        )}
      </Field>
    </Slot>
  );
}

/** The address of a page somewhere else, such as a social profile. */
export function UrlField({ field, base }: InputProps<"url">) {
  const t = useTranslations("admin.cust");
  return (
    <LatinInput
      name={`${base}.${field.name}`}
      label={t(`f.${field.label}`)}
      hint={t("f.urlHint")}
      inputMode="url"
      autoComplete="off"
      placeholder="https://"
    />
  );
}

export function EmailField({ field, base }: InputProps<"email">) {
  const t = useTranslations("admin.cust");
  return (
    <LatinInput
      name={`${base}.${field.name}`}
      label={t(`f.${field.label}`)}
      inputMode="email"
      autoComplete="off"
    />
  );
}

/**
 * Eastern Arabic digits would swap the groups of a number around, so its
 * characters are pinned to the order they are typed in.
 */
export function PhoneField({ field, base }: InputProps<"whatsapp" | "phone">) {
  const t = useTranslations("admin.cust");
  return (
    <LatinInput
      name={`${base}.${field.name}`}
      label={t(`f.${field.label}`)}
      hint={t(`f.${field.label}Hint`)}
      inputMode="tel"
      autoComplete="off"
      className="font-bold [unicode-bidi:bidi-override]"
    />
  );
}

export function YearField({ field, base }: InputProps<"year">) {
  const t = useTranslations("admin.cust");
  return (
    <div className="max-w-[230px]">
      <LatinInput
        name={`${base}.${field.name}`}
        label={t(`f.${field.label}`)}
        inputMode="numeric"
        maxLength={4}
        className="font-bold"
      />
    </div>
  );
}

export function MoneyField({ field, base }: InputProps<"money">) {
  const t = useTranslations("admin.cust");
  const { register } = useFormContext();
  const name = `${base}.${field.name}`;
  const error = useError(name);
  return (
    <Slot name={name}>
      <MoneyInput
        label={t(`f.${field.label}`)}
        hint={field.hint && t(`f.${field.hint}`)}
        error={error}
        registration={register(name)}
      />
    </Slot>
  );
}

/* ── Choices ─────────────────────────────────────────────────────────────── */

interface Option {
  value: string;
  label: string;
}

const toOption = ({ value, label }: Option) => (
  <option key={value} value={value}>
    {label}
  </option>
);

function Select({
  label,
  hint,
  value,
  options = [],
  groups = [],
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  options?: Option[];
  groups?: { label: string; options: Option[] }[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  // A value that is not on the list still has to be readable, and kept.
  const known = [...options, ...groups.flatMap((g) => g.options)].some(
    (option) => option.value === value,
  );
  return (
    <Field label={label} hint={hint} className="content-start">
      {(props) => (
        <span className="relative block">
          <select
            {...props}
            value={value}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            className={cn(
              props.className,
              "field-admin field-select pe-11 font-bold disabled:opacity-50",
            )}
          >
            {!known && <option value={value}>{value}</option>}
            {options.map(toOption)}
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map(toOption)}
              </optgroup>
            ))}
          </select>
          <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3.5 text-ox" />
        </span>
      )}
    </Field>
  );
}

const OTHER = "other";
const OWN = Object.values<string>(OWN_CONTACTS);
const LISTED = [...PAGE_PATHS.map(({ path }) => path), ...OWN];

/** Where a button leads: a page, one of our own contacts, or any address. */
export function LinkField({ field, base }: InputProps<"link">) {
  const t = useTranslations("admin.cust");
  const { round } = useEditor();
  const name = `${base}.${field.name}`;
  const [value, setValue] = useValue<string>(name);
  // Somebody typing "/about#team" passes "/" on the way. The box has to stay
  // until they choose something from the list, or the form starts over.
  const [typingIn, setTypingIn] = useState<number>();
  const typed = typingIn === round || !LISTED.includes(value);

  return (
    <div className="grid min-w-0 gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))]">
      <Select
        label={t(`f.${field.label}`)}
        hint={!typed && OWN.includes(value) ? t("f.ownHint") : undefined}
        value={typed ? OTHER : value}
        onChange={(next) => {
          setTypingIn(next === OTHER ? round : undefined);
          setValue(next === OTHER ? "" : next);
        }}
        groups={[
          {
            label: t("link.pages"),
            options: PAGE_PATHS.map(({ page, path }) => ({
              value: path,
              label: t(`pages.${page}`),
            })),
          },
          {
            label: t("link.own"),
            options: Object.entries(OWN_CONTACTS).map(([key, address]) => ({
              value: address,
              label: t(`link.${key}`),
            })),
          },
          {
            label: t("link.else"),
            options: [{ value: OTHER, label: t("link.other") }],
          },
        ]}
      />
      {typed && (
        <LatinInput
          name={name}
          label={t("f.href")}
          hint={t("f.hrefHint")}
          inputMode="url"
          autoComplete="off"
          placeholder="https://"
        />
      )}
    </div>
  );
}

export function DayField({ field, base }: InputProps<"day">) {
  const t = useTranslations("admin.cust");
  const locale = useLocale();
  const [value, setValue] = useValue<string>(`${base}.${field.name}`);
  return (
    <Select
      label={t(`f.${field.label}`)}
      value={value}
      onChange={setValue}
      options={Object.values(WeekDay).map((day) => ({
        value: day,
        label: weekDayName(day, locale, "long"),
      }))}
    />
  );
}

const HALF_HOURS = Array.from(
  { length: 48 },
  (_, i) =>
    `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
);

/** A list rather than `type="time"`, which follows the browser's language. */
export function TimeField({ field, base }: InputProps<"time">) {
  const t = useTranslations("admin.cust");
  const locale = useLocale();
  const [value, setValue] = useValue<string>(`${base}.${field.name}`);
  return (
    <Select
      label={t(`f.${field.label}`)}
      value={value}
      onChange={setValue}
      options={HALF_HOURS.map((time) => ({
        value: time,
        label: localizeDigits(time, locale),
      }))}
    />
  );
}

/** Month and year — the precision the page itself prints. Or no date at all. */
export function MonthField({ field, base }: InputProps<"month">) {
  const t = useTranslations("admin.cust");
  const locale = useLocale();
  const [value, setValue] = useValue<string>(`${base}.${field.name}`);
  const thisYear = new Date().getFullYear();
  const [year, month] = value ? value.split("-") : [String(thisYear), ""];
  const monthName = new Intl.DateTimeFormat(
    locale === "ar" ? "ar-PS" : "en-US",
    { month: "long", timeZone: "UTC" },
  );

  return (
    <div className="grid max-w-[460px] gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
      <Select
        label={t(`f.${field.label}`)}
        value={month}
        onChange={(next) => setValue(next && `${year}-${next}-01`)}
        options={[
          { value: "", label: t("f.noDate") },
          ...Array.from({ length: 12 }, (_, i) => ({
            value: String(i + 1).padStart(2, "0"),
            label: monthName.format(new Date(Date.UTC(2023, i, 1))),
          })),
        ]}
      />
      <Select
        label={t("f.year")}
        value={year}
        disabled={!month}
        onChange={(next) => setValue(`${next}-${month}-01`)}
        options={Array.from({ length: 10 }, (_, i) => ({
          value: String(thisYear + 1 - i),
          label: localizeDigits(String(thisYear + 1 - i), locale),
        }))}
      />
    </div>
  );
}

export function IconField({ field, base }: InputProps<"icon">) {
  const t = useTranslations("admin.cust");
  const labelId = useId();
  const [value, setValue] = useValue<IconName | null>(`${base}.${field.name}`);
  const options: (IconName | null)[] = [
    ...(field.optional ? [null] : []),
    ...Object.values(Icons),
  ];

  return (
    <div className="grid gap-[7px]">
      <span id={labelId} className="field-label">
        {t(`f.${field.label}`)}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-2"
      >
        {options.map((name) => {
          const label = t(`icons.${name ?? "none"}`);
          const on = value === name;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={on}
              title={label}
              aria-label={label}
              onClick={() => setValue(name)}
              className={cn(
                "grid size-11 place-items-center rounded-[14px] border-[3px] border-ox transition-colors",
                on
                  ? "bg-ox text-yolk"
                  : "bg-white text-ox enabled:hover:bg-yolk",
              )}
            >
              {name ? (
                <ContentIcon name={name} className="size-5" />
              ) : (
                <span
                  aria-hidden
                  className="text-[18px] leading-none font-bold"
                >
                  –
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function RatingField({ field, base }: InputProps<"rating">) {
  const t = useTranslations("admin.cust");
  const tr = useTranslations("home.revs");
  const locale = useLocale();
  const labelId = useId();
  const [value, setValue] = useValue<number>(`${base}.${field.name}`);

  return (
    <div className="grid gap-[7px]">
      <span id={labelId} className="field-label">
        {t(`f.${field.label}`)}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={tr("rating", { value: formatNumber(star, locale) })}
            onClick={() => setValue(star)}
            className={cn(
              "display text-[34px] leading-none transition-colors enabled:hover:text-red",
              star <= value ? "text-amber" : "text-ox/20",
            )}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Image ───────────────────────────────────────────────────────────────── */

export function ImageField({ field, base }: InputProps<"image">) {
  const t = useTranslations("admin.cust");
  const tp = useTranslations("admin.photos");
  const locale = useLocale();
  const errorId = useId();
  const { edit } = useAccess();
  const { upload, sending, problem, problemAt } = useEditor();
  const name = `${base}.${field.name}`;
  const value = useWatch({ name }) as Photo | null;
  const error = useError(name);
  const busy = sending.find(({ target }) => target === name);
  const onFiles = (files: File[]) => upload(files.slice(0, 1), name);

  return (
    <Slot name={name}>
      <div className="grid gap-[7px]">
        <span className="field-label">{t(`f.${field.label}`)}</span>
        {busy || value || !edit ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="h-[120px] w-[160px] flex-none overflow-hidden rounded-[18px] border-[3.5px] border-ox bg-white">
              {busy ? (
                <SendingPhoto photo={busy} />
              ) : (
                value && (
                  <FormPhoto
                    src={value.src}
                    className={field.contain ? "p-1.5" : "object-cover"}
                  />
                )
              )}
            </div>
            {edit && !busy && (
              <div className="grid max-w-[280px] justify-items-start gap-2.5">
                <DropZone
                  describedBy={errorId}
                  onFiles={onFiles}
                  className="rounded-full border-solid bg-yolk px-5 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.12em] hover:bg-ox hover:text-yolk"
                >
                  {t("changeImage")}
                </DropZone>
                <span className="text-[12px] leading-normal font-semibold text-mut">
                  {field.contain
                    ? t("f.cutoutHint")
                    : tp("formats", { mb: formatNumber(MAX_IMAGE_MB, locale) })}
                </span>
              </div>
            )}
          </div>
        ) : (
          <DropZone
            describedBy={errorId}
            onFiles={onFiles}
            className="min-h-[150px] max-w-[420px]"
          >
            <DropPrompt title={t("chooseImage")} />
          </DropZone>
        )}
        <FieldError
          id={errorId}
          message={(problemAt === name && problem) || error}
        />
      </div>
    </Slot>
  );
}
