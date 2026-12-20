import { z } from "zod";
import { safeLine } from "./safe-text";
import { ACTIONS, RESOURCES } from "@/lib/auth/permissions";
import { emailField } from "./site";

/**
 * Admin console schemas — same factory pattern as lib/schemas/site.ts, fed by
 * `useTranslations("admin.validation")`.
 */
type T = (key: string) => string;

/* ── Auth ────────────────────────────────────────────────────────────────── */

const currentPassword = (t: T) =>
  z.string().min(1, t("passRequired")).max(200);

/** bcrypt reads 72 bytes and silently ignores the rest, hence the ceiling. */
const newPassword = (t: T) =>
  z
    .string()
    .min(8, t("passShort"))
    .refine((v) => new TextEncoder().encode(v).length <= 72, t("passLong"));

export const loginSchema = (t: T) =>
  z.object({
    user: z.string().trim().min(1, t("userRequired")).max(190),
    // No length rule: it applies to choosing a password, not to typing one.
    pass: currentPassword(t),
    remember: z.boolean(),
  });

export type LoginValues = z.infer<ReturnType<typeof loginSchema>>;

export const forgotSchema = (t: T) =>
  z.object({
    reset: z.string().trim().min(1, t("userRequired")).max(190),
  });

export type ForgotValues = z.infer<ReturnType<typeof forgotSchema>>;

export const otpSchema = (t: T) =>
  z.object({
    // One field per cell keeps focus management and paste handling simple; the
    // refine below is what enforces "all six, digits only".
    digits: z
      .array(z.string())
      .length(6)
      .refine(
        (d) => d.every((c) => /^\d$/.test(c)),
        t("otpIncomplete"),
      ),
  });

export type OtpValues = z.infer<ReturnType<typeof otpSchema>>;

/** New password, typed twice. */
export const resetSchema = (t: T) =>
  z
    .object({ next: newPassword(t), confirm: z.string() })
    .refine((v) => v.next === v.confirm, {
      path: ["confirm"],
      message: t("passMatch"),
    });

export type ResetValues = z.infer<ReturnType<typeof resetSchema>>;

/* ── Staff ───────────────────────────────────────────────────────────────── */

const usernameField = (t: T) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .min(3, t("username"))
    .max(40, t("username"))
    .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/, t("username"));

const identityFields = (t: T) => ({
  nameEn: safeLine(t("noMarkup")).trim().min(1, t("nameEn")).max(80),
  nameAr: safeLine(t("noMarkup")).trim().min(1, t("nameAr")).max(80),
  username: usernameField(t),
  email: z.union([
    z.literal(""),
    emailField(t).toLowerCase().max(190, t("emailInvalid")),
  ]),
});

/** Parts of the console whose rows belong to a branch. */
export const BRANCH_BOUND = ["orders", "customers"] as const;

/**
 * An existing person keeps their password when the box is left empty.
 *
 * Who sees orders or customers needs somewhere to see them: every branch, or
 * at least one. Menu editors and the like need no branch at all.
 */
export const userSchema = (t: T, isNew: boolean) =>
  z
    .object({
      ...identityFields(t),
      password: isNew
        ? newPassword(t)
        : z.union([z.literal(""), newPassword(t)]),
      active: z.boolean(),
      permissions: z.record(
        z.enum(RESOURCES),
        z.record(z.enum(ACTIONS), z.boolean()),
      ),
      allBranches: z.boolean(),
      branchIds: z.array(z.number().int().positive()).max(200),
    })
    .refine(
      (v) =>
        v.allBranches ||
        v.branchIds.length > 0 ||
        !BRANCH_BOUND.some((resource) => v.permissions[resource]?.read),
      { path: ["branchIds"], message: t("branchRequired") },
    );

export type UserValues = z.infer<ReturnType<typeof userSchema>>;

/* ── Own account ─────────────────────────────────────────────────────────── */

/** `current` is only asked for when the username or email changes. */
export const accountSchema = (t: T) =>
  z.object({ ...identityFields(t), current: z.string().max(200) });

export type AccountValues = z.infer<ReturnType<typeof accountSchema>>;

export const passwordSchema = (t: T) =>
  z
    .object({
      current: currentPassword(t),
      next: newPassword(t),
      confirm: z.string(),
    })
    .refine((v) => v.next === v.confirm, {
      path: ["confirm"],
      message: t("passMatch"),
    });

export type PasswordValues = z.infer<ReturnType<typeof passwordSchema>>;

export const confirmSchema = (t: T) =>
  z.object({ current: currentPassword(t) });

export type ConfirmValues = z.infer<ReturnType<typeof confirmSchema>>;
