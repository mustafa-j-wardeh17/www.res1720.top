import { z } from "zod";
import { safeLine, safeText } from "./safe-text";
import { normalizePhone } from "@/lib/phone";

/**
 * Storefront form schemas.
 *
 * Every schema is a *factory* taking the translator, so validation messages are
 * localised by the same catalogue that renders the labels — one source of
 * truth, and switching language re-renders the errors in the new language.
 *
 * `T` matches the shape of next-intl's `useTranslations("validation")`.
 */
type T = (key: string) => string;

/**
 * A Palestinian or Israeli mobile, typed however the customer likes:
 * 0569470288, +970 56 947 0288, 00972-59-…, in Arabic digits too. See
 * lib/phone.ts.
 */
export const phoneField = (t: T) =>
  z
    .string()
    .trim()
    .min(1, t("phoneRequired"))
    .refine((v) => normalizePhone(v) !== null, t("phoneInvalid"));

export const nameField = (t: T) =>
  safeLine(t("noMarkup")).trim().min(1, t("nameRequired")).min(2, t("nameShort")).max(60);

/**
 * The addresses mail servers actually accept: a dot-atom local part (letters,
 * digits and . _ % + ' -, no leading, trailing or doubled dot) and a domain of
 * proper labels with an alphabetic TLD. Anything looser lets through strings
 * like `'a@b.com'` — quotes included — that look fine on screen and then
 * bounce at the SMTP server, or worse, smuggle header characters along.
 */
const EMAIL =
  /^(?!\.)(?!.*\.\.)[A-Za-z0-9._%+'-]{1,64}(?<!\.)@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

export const emailField = (t: T) =>
  z
    .string()
    .trim()
    .min(1, t("emailRequired"))
    .max(254)
    .refine((v) => EMAIL.test(v), t("emailInvalid"));

/* ── Contact ─────────────────────────────────────────────────────────────── */

export const contactSchema = (t: T) =>
  z.object({
    name: nameField(t),
    phone: phoneField(t),
    // The shop answers on WhatsApp, so an email is welcome but never required.
    email: z.union([z.literal(""), emailField(t)]),
    // One of the owner's own topics, in the visitor's language. It only goes
    // into the message; "" when the owner removed them all.
    topic: safeLine(t("noMarkup")).max(120),
    body: safeText(t("noMarkup"))
      .trim()
      .min(1, t("messageRequired"))
      .min(10, t("messageShort"))
      .max(2000),
  });

export type ContactValues = z.infer<ReturnType<typeof contactSchema>>;

/* ── Newsletter ──────────────────────────────────────────────────────────── */

export const newsletterSchema = (t: T) => z.object({ email: emailField(t) });

export type NewsletterValues = z.infer<ReturnType<typeof newsletterSchema>>;
