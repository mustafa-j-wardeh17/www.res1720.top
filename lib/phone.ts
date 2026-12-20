/**
 * Mobile numbers, the way the shop keeps them: `05XXXXXXXX`.
 *
 * Customers have no accounts, so a phone number is who they are. It has to come
 * out the same however it was typed — `+970 59-123-4567`, `00972591234567`,
 * `591234567`, or in Arabic digits — or one person becomes three customers.
 *
 * Accepted: Palestinian mobiles (056 Ooredoo, 059 Jawwal) and Israeli ones
 * (050–055, 058). 057 is not given out to anyone. Landlines (02, 04, 08, 09)
 * are not mobiles: the driver has to be able to reach the customer on the road.
 *
 * Shared by the browser and the server, which checks again.
 */

/** The stored form. */
export const PHONE_PATTERN = /^05[0-689]\d{7}$/;

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

/** `05XXXXXXXX`, or null when it is not a mobile number from here. */
export function normalizePhone(input: string): string | null {
  let digits = input
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)))
    // Spaces, dashes, dots, brackets and the invisible direction marks that
    // come along when a number is copied out of an Arabic sentence.
    .replace(/[\s\-–—.()‎‏‪-‮⁦-⁩]/g, "");

  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;

  // 972 or 970, sometimes with the national 0 left in: +970 059…
  const country = digits.match(/^97[02]0?(5\d{8})$/);
  if (country) digits = `0${country[1]}`;
  // The 0 forgotten: 591234567.
  else if (/^5\d{8}$/.test(digits)) digits = `0${digits}`;

  return PHONE_PATTERN.test(digits) ? digits : null;
}

/** `059-123-4567`. Always left to right, also on the Arabic site. */
export function formatPhone(phone: string): string {
  return PHONE_PATTERN.test(phone)
    ? `${phone.slice(0, 3)}-${phone.slice(3, 6)}-${phone.slice(6)}`
    : phone;
}

/**
 * A phone number to read: "059-123-4567", or "٠٥٩-١٢٣-٤٥٦٧" on the Arabic site.
 *
 * Arabic-Indic digits count as right-to-left text for the bidi algorithm, so
 * the dashes between them do too and the groups come out last-first, even
 * inside `dir="ltr"`. A left-to-right mark either side of each dash holds them
 * in order, wherever the number is put.
 */
export function displayPhone(phone: string, locale: string): string {
  const text = formatPhone(phone);
  if (locale !== "ar") return text;
  return text
    .replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)])
    .replace(/-/g, "\u200E-\u200E");
}

/** For `tel:` links: the national form dials from both networks. */
export const telHref = (phone: string) => `tel:${phone}`;

/** WhatsApp wants the country code: Palestinian prefixes are on +970. */
export function whatsappNumber(phone: string): string {
  const country = /^05[69]/.test(phone) ? "970" : "972";
  return `${country}${phone.slice(1)}`;
}
