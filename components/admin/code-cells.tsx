"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn, formatNumber, toLatinDigits } from "@/lib/utils";

const LENGTH = 6;
export const EMPTY_CODE: string[] = Array(LENGTH).fill("");

/**
 * Six boxes for a six-digit code.
 *
 * They behave the way people expect a code box to: typing advances, Backspace
 * on an empty cell steps back, arrow keys move, and pasting a whole code — or
 * letting the password manager fill it in — lands in every cell at once. Digits
 * from an Arabic keyboard count. The row is forced LTR because a numeric code
 * reads left-to-right even in Arabic.
 */
export function CodeCells({
  value,
  onChange,
  invalid,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  invalid: boolean;
}) {
  const t = useTranslations("admin.auth");
  const locale = useLocale();
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (index: number) =>
    inputs.current[Math.max(0, Math.min(index, LENGTH - 1))]?.focus();

  const digitsIn = (raw: string) => toLatinDigits(raw).replace(/\D/g, "");

  const fill = (digits: string) => {
    onChange(EMPTY_CODE.map((_, i) => digits[i] ?? ""));
    focus(digits.length);
  };

  const write = (index: number, raw: string) => {
    const digits = digitsIn(raw);
    if (digits.length >= LENGTH) return fill(digits);
    // Typing over a filled cell gives both digits, in either order depending on
    // where the caret was. Keep the one that was not there before.
    const typedFirst = digits.length > 1 && digits.endsWith(value[index]);
    const digit = value[index] && typedFirst ? digits[0] : digits.slice(-1);
    onChange(value.map((old, i) => (i === index ? digit : old)));
    if (digit) focus(index + 1);
  };

  const onKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Backspace" && !value[index]) {
      event.preventDefault();
      focus(index - 1);
    }
    if (event.key === "ArrowLeft") focus(index - 1);
    if (event.key === "ArrowRight") focus(index + 1);
  };

  return (
    <div dir="ltr" className="flex justify-between gap-2.5">
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(node) => {
            inputs.current[index] = node;
          }}
          value={digit}
          onChange={(event) => write(index, event.target.value)}
          onKeyDown={(event) => onKeyDown(index, event)}
          onPaste={(event) => {
            const digits = digitsIn(event.clipboardData.getData("text"));
            if (!digits) return;
            event.preventDefault();
            fill(digits);
          }}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={t("otpCell", { n: formatNumber(index + 1, locale) })}
          aria-invalid={invalid}
          className={cn(
            "display aspect-[0.86] w-full min-w-0 rounded-2xl border-4 bg-white pt-1.5 text-center text-[32px] text-ox sh-4 shc-soft",
            digit ? "border-red" : "border-ox",
          )}
        />
      ))}
    </div>
  );
}
