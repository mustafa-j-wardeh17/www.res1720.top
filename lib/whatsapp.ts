const SEP = "━━━━━━━━━━━━━━";

/** Opens a chat with the shop, with the message already typed if there is one. */
export const waLink = (number: string, text?: string) =>
  `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** "+970 56 947 0288" → `tel:+970569470288`. */
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export const mailLink = (email: string) => `mailto:${email}`;

/** The label bundle a message needs, read from the `wa` message namespace. */
export type WaLabels = (key: string) => string;

/** Compose the contact-page enquiry. */
export function buildContactMessage(
  t: WaLabels,
  input: {
    name: string;
    phone: string;
    email: string;
    /** "" when the form has no topics to choose from. */
    topic: string;
    body: string;
  },
): string {
  return [
    t("msgTitle"),
    SEP,
    t("name") + input.name.trim(),
    t("phone") + input.phone.trim(),
    input.email.trim() ? t("email") + input.email.trim() : null,
    input.topic ? t("topic") + input.topic : null,
    SEP,
    input.body.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}
