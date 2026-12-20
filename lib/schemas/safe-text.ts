import { z } from "zod";

// ════════════════════════════════════════════════════════════════════════════
//  SAFE TEXT — the rule every free-text field on the site goes through.
//
//  React already escapes whatever it renders, and the CSP refuses any script
//  without this request's nonce, so a stray `<script>` would be printed, not
//  run. This is the third wall, at the door: text that is meant to be plain
//  never *contains* markup, so nothing downstream — an email, a WhatsApp
//  message, an export, a future template — ever has to be trusted to escape it.
//
//  Two steps, in this order:
//    1. clean   — Unicode NFC, Windows line ends to \n, and out go the control
//                 codes, zero-width characters and direction overrides that are
//                 used to hide or reverse text (a "Trojan Source" trick).
//    2. refuse  — anything shaped like an HTML tag, a script URL or an HTML
//                 data URL. Refused, not stripped: silently changing what a
//                 person typed hides the problem from them.
//
//  Used by the schemas in this folder, which run in the browser (for the
//  messages) and again on the server (for the decision).
// ════════════════════════════════════════════════════════════════════════════

/** C0/C1 controls except tab and newline, zero-widths, bidi overrides, BOM. */
const INVISIBLE =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;

export const cleanText = (value: string) =>
  value.normalize("NFC").replace(/\r\n?/g, "\n").replace(INVISIBLE, "");

/**
 * `<b`, `</`, `<!--`, `<?xml`, `<svg/onload=…>`, `javascript:`, `vbscript:`,
 * `data:text/html`. "Under < 5 minutes" and "2 < 3" are fine: a `<` followed by
 * a space or a digit is not a tag.
 */
const MARKUP =
  /<\s*[a-z!?/]|(?:java|vb)script\s*:|data\s*:\s*text\/html|&#x?0*(?:60|3c);?\s*[a-z/!]/i;

export const hasMarkup = (value: string) => MARKUP.test(value);

/**
 * A plain-text string: cleaned, then refused if it carries markup. Chain the
 * usual `.trim().min().max()` after it.
 */
export const safeText = (message = "noMarkup") =>
  z
    .string()
    .overwrite(cleanText)
    .refine((value) => !hasMarkup(value), message);

/** One line only: names, subjects, labels. Newlines become spaces. */
export const safeLine = (message = "noMarkup") =>
  safeText(message).overwrite((value) => value.replace(/\s*\n\s*/g, " "));
