"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import type { Result } from "@/lib/actions/result";
import { useSubmit } from "@/lib/hooks/use-submit";
import { cn, localizeDigits } from "@/lib/utils";
import { Field } from "@/components/ui/field";
import { CheckIcon, ChevronIcon, TrashIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { SubmitButton } from "@/components/admin/submit-button";
import { LangTag, PageHead } from "@/components/admin/ui";

/** The pieces the category form and the product form have in common. */

export const CARD =
  "min-w-0 rounded-3xl border-4 border-ox bg-cream2 p-[clamp(18px,2vw,26px)] sh-6";
export const HEADING = "display text-[26px] leading-none text-ox";
export const COLUMN = "grid min-w-0 content-start gap-[clamp(14px,1.8vw,20px)]";

/** Title, cancel and save. */
export function FormHead({
  title,
  subtitle,
  isNew,
  busy,
  onCancel,
}: {
  title: string;
  subtitle: string;
  isNew: boolean;
  busy: boolean;
  onCancel: () => void;
}) {
  const t = useTranslations("admin.c");
  return (
    <PageHead
      title={title}
      subtitle={subtitle}
      actions={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-sm bg-cream2 text-ox sh-4 hover:bg-cream"
          >
            {t("cancel")}
          </button>
          <SubmitButton busy={busy} busyLabel={t("saving")}>
            <CheckIcon className="size-4" />
            {t(isNew ? "save" : "saveChanges")}
          </SubmitButton>
        </>
      }
    />
  );
}

/** One text box, in the direction of the language it is written in. */
export function CopyInput({
  lang,
  label,
  placeholder,
  hint,
  error,
  registration,
  long,
  maxLength,
  autoFocus,
}: {
  lang: "en" | "ar";
  label: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  registration: UseFormRegisterReturn;
  long?: boolean;
  maxLength?: number;
  /** Taken when the form opens in a dialog. */
  autoFocus?: boolean;
}) {
  return (
    <Field
      className="content-start"
      label={
        <span className="flex items-center gap-2">
          <LangTag lang={lang} />
          {label}
        </span>
      }
      hint={hint}
      error={error}
    >
      {(props) => {
        const control = {
          ...props,
          ...registration,
          lang,
          dir: lang === "ar" ? "rtl" : "ltr",
          placeholder,
          maxLength,
          "data-autofocus": autoFocus || undefined,
        };
        return long ? (
          <textarea
            {...control}
            rows={3}
            className={cn(props.className, "field-admin field-area")}
          />
        ) : (
          <input {...control} className={cn(props.className, "field-admin")} />
        );
      }}
    </Field>
  );
}

/** Two columns that fold into one when there is no room. */
export function Pair({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))]">
      {children}
    </div>
  );
}

export function SlugInput({
  error,
  placeholder,
  hint,
  maxLength,
  registration,
  onGenerate,
}: {
  error?: string;
  placeholder: string;
  /** What it is for, when that is not a link. */
  hint?: string;
  maxLength?: number;
  registration: UseFormRegisterReturn;
  onGenerate: () => void;
}) {
  const t = useTranslations("admin.catF");
  return (
    <Field label={t("slug")} hint={hint ?? t("slugHint")} error={error}>
      {(props) => (
        <span
          dir="ltr"
          className={cn(
            "flex items-center overflow-hidden rounded-[14px] border-[3.5px] bg-white focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-red",
            error ? "border-red" : "border-ox",
          )}
        >
          <input
            id={props.id}
            aria-invalid={props["aria-invalid"]}
            aria-describedby={props["aria-describedby"]}
            {...registration}
            placeholder={placeholder}
            maxLength={maxLength}
            autoCapitalize="none"
            spellCheck={false}
            className="min-w-0 flex-1 border-0 bg-transparent px-3.5 pt-[13px] pb-2.5 font-bold outline-none"
          />
          <button
            type="button"
            onClick={onGenerate}
            className="m-[5px] flex-none rounded-[10px] border-[2.5px] border-ox bg-yolk px-[13px] pt-2 pb-1.5 text-[10.5px] font-extrabold tracking-[0.12em] text-ox transition-colors hover:bg-ox hover:text-yolk"
          >
            {t("gen")}
          </button>
        </span>
      )}
    </Field>
  );
}

export function SelectInput({
  label,
  error,
  registration,
  children,
}: {
  label: string;
  error?: string;
  registration: UseFormRegisterReturn;
  children: React.ReactNode;
}) {
  return (
    <Field label={label} error={error} className="content-start">
      {(props) => (
        <span className="relative block">
          <select
            {...props}
            {...registration}
            className={cn(
              props.className,
              "field-admin field-select pe-11 font-bold",
            )}
          >
            {children}
          </select>
          <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3.5 text-ox" />
        </span>
      )}
    </Field>
  );
}

/** An amount in shekels. Typed as text, so "١٢٫٥" is as good as "12.5". */
export function MoneyInput({
  label,
  hint,
  error,
  registration,
  signed,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string;
  registration: UseFormRegisterReturn;
  /** May go below zero. A phone's number pad has no minus key. */
  signed?: boolean;
}) {
  const locale = useLocale();
  return (
    <Field label={label} hint={hint} error={error} className="content-start">
      {(props) => (
        <span
          dir="ltr"
          className={cn(
            "flex items-center overflow-hidden rounded-[14px] border-[3.5px] bg-white focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-red",
            error ? "border-red" : "border-ox",
          )}
        >
          <input
            id={props.id}
            aria-invalid={props["aria-invalid"]}
            aria-describedby={props["aria-describedby"]}
            {...registration}
            inputMode={signed ? "text" : "decimal"}
            autoComplete="off"
            placeholder={localizeDigits("0", locale)}
            className="min-w-0 flex-1 border-0 bg-transparent px-3.5 pt-[13px] pb-2.5 text-[16px] font-extrabold outline-none"
          />
          <span
            aria-hidden
            className="display flex-none bg-yolk px-3.5 pt-[13px] pb-2.5 text-[19px] text-ox"
          >
            ₪
          </span>
        </span>
      )}
    </Field>
  );
}

export function StatusSwitch({
  label,
  value,
  onChange,
}: {
  label: string;
  value: "live" | "draft";
  onChange: (value: "live" | "draft") => void;
}) {
  const t = useTranslations("admin.c");
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex gap-2 rounded-full border-[3px] border-ox bg-cream p-1"
    >
      {(["live", "draft"] as const).map((status) => (
        <button
          key={status}
          type="button"
          role="radio"
          aria-checked={value === status}
          onClick={() => onChange(status)}
          className={cn(
            "flex-1 rounded-full px-2 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.12em] text-ox transition-colors",
            value === status && (status === "live" ? "bg-grass" : "bg-yolk"),
          )}
        >
          {t(status)}
        </button>
      ))}
    </div>
  );
}

/** The red box at the foot of an edit page, and the question it asks first. */
export function DangerZone({
  body,
  button,
  question,
  onDelete,
  onDeleted,
}: {
  body: string;
  button: string;
  question: string;
  onDelete: () => Promise<Result>;
  onDeleted: () => void;
}) {
  const t = useTranslations("admin.catF");
  const [asking, setAsking] = useState(false);
  const { submit, busy, error } = useSubmit();

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-4 border-ox bg-red p-[clamp(18px,2vw,24px)] sh-6">
      <div className="min-w-0">
        <h2 className="display text-[24px] leading-none text-yolk">
          {t("danger")}
        </h2>
        <p className="mt-2 max-w-[460px] text-[13px] leading-normal font-semibold text-white">
          {body}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="btn rounded-full border-[3px] border-cream bg-ox px-[22px] pt-[13px] pb-2.5 text-[12px] tracking-[0.14em] text-cream hover:bg-white hover:text-red"
      >
        <TrashIcon className="size-4" />
        {button}
      </button>
      {asking && (
        <ConfirmDialog
          title={question}
          body={body}
          action={button}
          busy={busy}
          error={error}
          onClose={() => setAsking(false)}
          onConfirm={() => submit(onDelete, onDeleted)}
        />
      )}
    </section>
  );
}
