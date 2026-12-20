"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";
import { AlertIcon } from "./icons";

/**
 * Form-field plumbing shared by every form in the product.
 *
 * `Field` owns the accessibility wiring — label association, `aria-invalid`,
 * `aria-describedby` pointing at the live error region — so individual forms
 * only describe their inputs. It renders the control through a function child
 * so the ids it generates can be spread onto whatever element is used.
 */
export interface FieldControlProps {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
  className: string;
}

export function Field({
  label,
  error,
  hint,
  className,
  controlClassName,
  labelClassName,
  children,
}: {
  label?: React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  controlClassName?: string;
  labelClassName?: string;
  children: (props: FieldControlProps) => React.ReactNode;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className={cn("grid grid-cols-1 gap-[7px]", className)}>
      {label ? (
        <label htmlFor={id} className={cn("field-label", labelClassName)}>
          {label}
        </label>
      ) : null}

      {children({
        id,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy,
        className: cn("field", error && "field-invalid", controlClassName),
      })}

      {hint ? (
        <span id={hintId} className="text-[12px] font-semibold text-mut">
          {hint}
        </span>
      ) : null}

      <FieldError id={errorId} message={error} />
    </div>
  );
}

/** Inline error line. Always mounted as a live region so SRs announce changes. */
export function FieldError({
  id,
  message,
}: {
  id?: string;
  message?: string;
}) {
  return (
    <span id={id} role="alert" aria-live="polite" className="contents">
      {message ? (
        <span className="field-error animate-[pop_0.2s_ease_both]">
          <AlertIcon className="size-[15px] shrink-0" />
          {message}
        </span>
      ) : null}
    </span>
  );
}

/** Form-level failure banner (bad credentials, incomplete code, …). */
export function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="form-alert">
      <AlertIcon className="size-[18px] shrink-0" />
      {message}
    </div>
  );
}
