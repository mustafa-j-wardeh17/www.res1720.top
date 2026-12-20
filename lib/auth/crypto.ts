import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
} from "node:crypto";

/**
 * A key for one purpose, derived from AUTH_SECRET. Separate purposes get
 * separate keys, so the one that encrypts is never the one that signs.
 */
function keyFor(purpose: string): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET is missing or shorter than 32 characters — see .env.example.",
    );
  }
  return Buffer.from(
    hkdfSync("sha256", secret, "", `smashfire:${purpose}`, 32),
  );
}

/** An unguessable cookie value. */
export const randomToken = () => randomBytes(32).toString("base64url");

/** For long random values. They cannot be guessed back, so no key is needed. */
export const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

/**
 * For short values such as a six-digit code: a million plain hashes take a
 * second to try, so these need a key that is not in the database.
 */
export const keyedHash = (value: string) =>
  createHmac("sha256", keyFor("codes")).update(value).digest("hex");

/**
 * The secret part of a customer's order link, worked out again from what the
 * order already stores, so the link itself never has to be kept.
 */
export const orderLinkToken = (seed: string) =>
  createHmac("sha256", keyFor("order-link"))
    .update(seed)
    .digest("base64url")
    .slice(0, 32);

/**
 * AES-256-GCM. The result carries its own IV and tag: `iv.tag.text`. Each
 * `purpose` has its own key: two-factor secrets ("totp"), the card company's
 * key ("lahza").
 */
export function encrypt(text: string, purpose = "totp"): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(purpose), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body]
    .map((part) => part.toString("base64url"))
    .join(".");
}

export function decrypt(sealed: string, purpose = "totp"): string {
  const [iv, tag, body] = sealed
    .split(".")
    .map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", keyFor(purpose), iv, {
    authTagLength: 16,
  });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString(
    "utf8",
  );
}

/**
 * The secret part of a subscriber's unsubscribe link. Worked out from the row,
 * like order links, so there is nothing to store and nothing to leak.
 */
export const unsubscribeToken = (id: number, email: string) =>
  createHmac("sha256", keyFor("unsubscribe"))
    .update(`${id}:${email.toLowerCase()}`)
    .digest("base64url")
    .slice(0, 32);
