"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { UseFormRegisterReturn } from "react-hook-form";
import { cn } from "@/lib/utils";
import { Field } from "@/components/ui/field";

/** A password box with its show / hide switch. */
export function PasswordField({
  label,
  hint,
  error,
  registration,
  autoComplete,
  inputClassName = "field-admin",
  labelClassName,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  registration: UseFormRegisterReturn;
  /** "current-password" or "new-password", so password managers help. */
  autoComplete: "current-password" | "new-password";
  inputClassName?: string;
  labelClassName?: string;
  /** An extra button on the label's line. */
  children?: (reveal: () => void) => React.ReactNode;
}) {
  const t = useTranslations("admin.c");
  const [shown, setShown] = useState(false);

  return (
    <Field
      label={
        <span className="flex items-center justify-between gap-2.5">
          {label}
          <span className="flex items-center gap-4">
            {children?.(() => setShown(true))}
            <button
              type="button"
              aria-pressed={shown}
              onClick={() => setShown((v) => !v)}
              className="text-[11px] font-extrabold tracking-[0.14em] text-red"
            >
              {shown ? t("hide") : t("show")}
            </button>
          </span>
        </span>
      }
      labelClassName={labelClassName}
      hint={hint}
      error={error}
    >
      {(props) => (
        <input
          {...props}
          {...registration}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          spellCheck={false}
          autoCapitalize="none"
          className={cn(props.className, "tracking-[0.06em]", inputClassName)}
        />
      )}
    </Field>
  );
}
