import { z } from "zod";
import { WEB, withScheme } from "./links";
import { safeLine, safeText } from "./safe-text";

/**
 * The announcement form in Subscribers. Same factory pattern as the other
 * console schemas, fed by `useTranslations("admin.validation")`; the send
 * action parses with it again.
 */
type T = (key: string, values?: { max: number }) => string;

/** A page of this site ("/menu") or a full https address. */
const leadsToSite = (v: string) => /^\/(?![/\\])[\w\-/?=&#.%]*$/.test(v) || WEB.test(v);

export const announcementSchema = (t: T) =>
  z
    .object({
      subjectEn: safeLine(t("noMarkup")).trim().min(3, t("textEn")).max(160, t("tooLong", { max: 160 })),
      subjectAr: safeLine(t("noMarkup")).trim().min(3, t("textAr")).max(160, t("tooLong", { max: 160 })),
      bodyEn: safeText(t("noMarkup")).trim().min(10, t("textEn")).max(5000, t("tooLong", { max: 5000 })),
      bodyAr: safeText(t("noMarkup")).trim().min(10, t("textAr")).max(5000, t("tooLong", { max: 5000 })),
      linkHref: z
        .string()
        .trim()
        .max(500, t("tooLong", { max: 500 }))
        .transform(withScheme)
        .refine((v) => v === "" || leadsToSite(v), t("linkFormat")),
      linkLabelEn: safeLine(t("noMarkup")).trim().max(60, t("tooLong", { max: 60 })),
      linkLabelAr: safeLine(t("noMarkup")).trim().max(60, t("tooLong", { max: 60 })),
    })
    .refine((v) => !v.linkHref || v.linkLabelEn, {
      path: ["linkLabelEn"],
      message: t("textEn"),
    })
    .refine((v) => !v.linkHref || v.linkLabelAr, {
      path: ["linkLabelAr"],
      message: t("textAr"),
    });

export type AnnouncementValues = z.input<ReturnType<typeof announcementSchema>>;
