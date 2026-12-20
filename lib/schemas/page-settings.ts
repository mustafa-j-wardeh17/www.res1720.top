import { z } from "zod";
import { safeText } from "./safe-text";
import { ContentIcon, WeekDay } from "@/lib/generated/prisma/enums";
import {
  inputsOf,
  MAX_ROWS,
  type CopyDef,
  type FieldDef,
  type LeafDef,
  type RecordDef,
} from "@/lib/page-settings";
import { toLatinDigits } from "@/lib/utils";
import { MONEY, photo, typed } from "./catalogue";
import { leadsSomewhere, WEB, withScheme } from "./links";
import { emailField } from "./site";

/**
 * The rules of the customization page, made from its description in
 * `lib/page-settings.ts`. Same factory pattern as the other schemas, fed by
 * `useTranslations("admin.validation")`; the save action parses with them again.
 */
type T = (key: string, values?: { max: number }) => string;

/* ── Single inputs ───────────────────────────────────────────────────────── */

const address = (t: T) =>
  z
    .string()
    .trim()
    .min(1, t("link"))
    .transform(withScheme)
    .pipe(z.string().max(500, t("tooLong", { max: 500 })));

const PHONE = /^\+?[\d\s().-]{7,29}$/;

function input(field: Exclude<LeafDef, CopyDef>, t: T): z.ZodType {
  switch (field.kind) {
    case "image":
      return photo.nullable().refine((v) => v !== null, t("photo"));
    case "link":
      return address(t).refine(leadsSomewhere, t("linkFormat"));
    case "url":
      return address(t).refine((v) => WEB.test(v), t("urlFormat"));
    case "icon":
      return field.optional
        ? z.enum(ContentIcon).nullable()
        : z.enum(ContentIcon);
    case "rating":
      return z.int().min(1).max(5);
    case "year":
      return typed(/^\d{4}$/, t("year")).refine(
        (n) => n >= 1900 && n <= new Date().getFullYear(),
        t("year"),
      );
    case "month":
      return z
        .union([z.literal(""), z.iso.date()])
        .transform((v) => (v ? new Date(v) : null));
    case "day":
      return z.enum(WeekDay);
    case "time":
      return z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
    case "whatsapp":
      // Kept as wa.me wants it: digits, from the country code on.
      return z
        .string()
        .transform((v) =>
          toLatinDigits(v)
            .replace(/[\s().-]/g, "")
            .replace(/^(?:\+|00)/, ""),
        )
        .refine((v) => /^[1-9]\d{7,14}$/.test(v), t("whatsapp"));
    case "phone":
      return z
        .string()
        .transform((v) => toLatinDigits(v).trim())
        .refine((v) => PHONE.test(v), t("phone"));
    case "email":
      return emailField(t).max(190, t("emailInvalid"));
    case "money":
      if (!field.optional) return typed(MONEY, t("money"));
      return z
        .string()
        .transform((v) => (v.trim() ? v : null))
        .pipe(typed(MONEY, t("money")).nullable());
  }
}

/* ── Put together ────────────────────────────────────────────────────────── */

const isObject = ({ value }: { value: unknown }) =>
  typeof value === "object" && value !== null;

/** One object of inputs. Dotted names become objects inside it. */
function objectOf(
  fields: FieldDef[],
  t: T,
  extra: Record<string, z.ZodType> = {},
): z.ZodType {
  const shape = { ...extra };
  const nested: Record<string, FieldDef[]> = {};
  const pairs: string[] = [];

  for (const field of inputsOf(fields)) {
    const dot = field.name.indexOf(".");
    if (dot > 0) {
      (nested[field.name.slice(0, dot)] ??= []).push({
        ...field,
        name: field.name.slice(dot + 1),
      } as FieldDef);
    } else if (field.kind === "list") {
      shape[field.name] = z
        .array(
          // A row that is in the database carries its id.
          objectOf(field.fields, t, { id: z.int().positive().optional() }),
        )
        .max(MAX_ROWS);
    } else if (field.kind === "copy") {
      const text = safeText(t("noMarkup"))
        .trim()
        .max(field.max, t("tooLong", { max: field.max }));
      shape[`${field.name}En`] = field.optional
        ? text
        : text.min(1, t("textEn"));
      shape[`${field.name}Ar`] = field.optional
        ? text
        : text.min(1, t("textAr"));
      if (field.optional) pairs.push(field.name);
    } else {
      shape[field.name] = input(field, t);
    }
  }

  for (const [name, children] of Object.entries(nested)) {
    shape[name] = objectOf(children, t);
  }

  // "buttons.0", "buttons.1": a list with a fixed number of places.
  const names = Object.keys(shape);
  if (names.length > 0 && names.every((name) => /^\d+$/.test(name))) {
    return z.tuple(names.map((name) => shape[name]) as [z.ZodType]);
  }

  // What may be left out is left out of both languages, or of neither.
  return pairs.reduce<z.ZodObject>(
    (object, name) =>
      object
        .refine((v) => !v[`${name}Ar`] || v[`${name}En`], {
          path: [`${name}En`],
          message: t("pairEn"),
          when: isObject,
        })
        .refine((v) => !v[`${name}En`] || v[`${name}Ar`], {
          path: [`${name}Ar`],
          message: t("pairAr"),
          when: isObject,
        }),
    z.object(shape),
  );
}

export const recordSchema = (record: RecordDef, t: T) =>
  objectOf(record.fields, t, {
    version: z.union([z.literal(""), z.iso.datetime()]),
    ...(record.table === "section" && { visible: z.boolean() }),
  }) as z.ZodType<Record<string, unknown>>;
