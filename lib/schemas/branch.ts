import { z } from "zod";
import { inRegion, type LatLng } from "@/lib/branches/geo";
import { WeekDay } from "@/lib/generated/prisma/enums";
import { toLatinDigits } from "@/lib/utils";
import { safeLine } from "./safe-text";

/**
 * A branch, as the owner fills it in on Dashboard → Branches. Every field is
 * required: a branch is shown to customers on About and Contact (call,
 * WhatsApp, directions) and routed to by distance, so a blank phone or a
 * missing pin would be a broken card or a branch that is never "nearest".
 *
 * The same rules run in the browser, with messages from
 * `admin.validation.branch.*`, and again in `saveBranch()` with `silent`.
 */
type T = (key: string) => string;

/** 24-hour "HH:MM". */
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** As people write a number: +970 2 222 0000, (02) 222-0000, ٠٥٩٩… */
const PHONE = /^\+?[\d\s().-]+$/;

/**
 * "31.53, 35.09", or a Google Maps link (…/@31.53,35.09,17z or ?q=31.53,35.09).
 * Empty → null; not a location → undefined; a location → where it is.
 */
export function readLocation(text: string): LatLng | null | undefined {
  const value = toLatinDigits(text).trim();
  if (!value) return null;
  const match =
    value.match(/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) ??
    value.match(/[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/) ??
    value.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,،\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return undefined;
  return { lat: Number(match[1]), lng: Number(match[2]) };
}

/** The letters each language's field must have at least one of. */
const SCRIPT = { En: /[a-z]/i, Ar: /[\u0600-\u06ff]/ } as const;

const name = (t: T, lang: "En" | "Ar") =>
  safeLine(t("branch.noMarkup"))
    .trim()
    .min(1, t(`branch.name${lang}`))
    .min(2, t("branch.nameShort"))
    .max(80, t("branch.nameLong"))
    .regex(SCRIPT[lang], t(`branch.script${lang}`));

const address = (t: T, lang: "En" | "Ar") =>
  safeLine(t("branch.noMarkup"))
    .trim()
    .min(1, t(`branch.address${lang}`))
    .min(5, t("branch.addressShort"))
    .max(255, t("branch.addressLong"))
    .regex(SCRIPT[lang], t(`branch.script${lang}`));

const time = (t: T, key: "opensAt" | "closesAt") =>
  z.string().trim().min(1, t(`branch.${key}`)).regex(TIME, t("branch.timeFormat"));

export const branchSchema = (t: T) =>
  z
    .object({
      id: z.number().int().positive().nullable(),
      nameEn: name(t, "En"),
      nameAr: name(t, "Ar"),
      addressEn: address(t, "En"),
      addressAr: address(t, "Ar"),
      // Kept as written (spaces and all): it is what customers read.
      phone: z
        .string()
        .transform((v) => toLatinDigits(v).trim().replace(/\s+/g, " "))
        .pipe(
          z
            .string()
            .min(1, t("branch.phone"))
            .max(30, t("branch.phoneFormat"))
            .regex(PHONE, t("branch.phoneFormat"))
            .refine((v) => {
              const digits = v.replace(/\D/g, "").length;
              return digits >= 9 && digits <= 15;
            }, t("branch.phoneFormat")),
        ),
      // Stored as wa.me wants it: country code first, digits only.
      whatsapp: z
        .string()
        .transform((v) =>
          toLatinDigits(v)
            .trim()
            .replace(/[\s().-]/g, "")
            .replace(/^(?:\+|00)/, ""),
        )
        .pipe(
          z
            .string()
            .min(1, t("branch.whatsapp"))
            .regex(/^\d+$/, t("branch.whatsappFormat"))
            .regex(/^[1-9]\d{7,14}$/, t("branch.whatsappCountry")),
        ),
      // The text the owner typed or pasted, read into a point.
      location: z
        .string()
        .transform((v, ctx) => {
          const point = readLocation(v);
          if (point === null) {
            ctx.addIssue({ code: "custom", message: t("branch.location") });
            return z.NEVER;
          }
          if (point === undefined) {
            ctx.addIssue({ code: "custom", message: t("branch.locationFormat") });
            return z.NEVER;
          }
          if (!inRegion(point)) {
            ctx.addIssue({ code: "custom", message: t("branch.locationRegion") });
            return z.NEVER;
          }
          return point;
        }),
      dayStart: z.enum(WeekDay, t("branch.day")),
      dayEnd: z.enum(WeekDay, t("branch.day")),
      opensAt: time(t, "opensAt"),
      closesAt: time(t, "closesAt"),
      active: z.boolean(),
      deliveryEnabled: z.boolean(),
      pickupEnabled: z.boolean(),
    })
    // Same time both ends would be a branch that is never open.
    .refine((b) => b.opensAt !== b.closesAt, {
      path: ["closesAt"],
      message: t("branch.timeSame"),
    })
    // A branch that neither delivers nor hands over takes no orders at all.
    .refine((b) => b.deliveryEnabled || b.pickupEnabled, {
      path: ["deliveryEnabled"],
      message: t("branch.service"),
    });

export type BranchValues = z.input<ReturnType<typeof branchSchema>>;
export type BranchData = z.output<ReturnType<typeof branchSchema>>;

/** The first message for each field, for showing them all at once. */
export function branchErrors(
  issues: z.core.$ZodIssue[],
): Partial<Record<keyof BranchValues, string>> {
  const errors: Partial<Record<keyof BranchValues, string>> = {};
  for (const issue of issues) {
    const field = issue.path[0] as keyof BranchValues | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}
