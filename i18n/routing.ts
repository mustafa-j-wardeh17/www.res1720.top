import { defineRouting } from "next-intl/routing";

export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];

/** Locales that read right-to-left — drives `dir`, mirrored icons and RTL-only type rules. */
const rtlLocales: readonly string[] = ["ar"];

export function isRtl(locale: string): boolean {
  return rtlLocales.includes(locale);
}

export const routing = defineRouting({
  locales,
  defaultLocale: "ar",
  localePrefix: "always",
});
