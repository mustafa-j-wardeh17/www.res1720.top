import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Time-based one-time passwords (RFC 6238) with the settings every
 * authenticator app assumes: SHA-1, six digits, a new code every 30 seconds.
 */
const STEP_SECONDS = 30;
const DIGITS = 6;
const ISSUER = "SMASHFIRE";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** 160 random bits in base32, the form authenticator apps take. */
export function newTotpSecret(): string {
  // 256 is a multiple of 32, so the remainder is not biased.
  return Array.from(randomBytes(32), (byte) => ALPHABET[byte % 32]).join("");
}

function base32Decode(text: string): Buffer {
  const bytes: number[] = [];
  let bits = 0;
  let buffer = 0;
  for (const char of text) {
    buffer = (buffer << 5) | ALPHABET.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
      buffer &= (1 << bits) - 1;
    }
  }
  return Buffer.from(bytes);
}

export function totpAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac("sha1", base32Decode(secret))
    .update(counter)
    .digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const value = hash.readUInt32BE(offset) & 0x7fffffff;
  return String(value % 10 ** DIGITS).padStart(DIGITS, "0");
}

/**
 * The step a code belongs to, or null if it is wrong. One step either side is
 * accepted, for phones whose clock is a little off.
 *
 * `lastStep` is the step of the last code this person used: anything up to and
 * including it is refused, so a code read over someone's shoulder is worthless.
 */
export function matchTotp(
  secret: string,
  code: string,
  lastStep: number | null,
  now = Date.now(),
): number | null {
  const current = Math.floor(now / 1000 / STEP_SECONDS);
  for (const step of [current, current - 1, current + 1]) {
    if (lastStep !== null && step <= lastStep) continue;
    const expected = Buffer.from(totpAt(secret, step));
    const given = Buffer.from(code);
    if (given.length === expected.length && timingSafeEqual(given, expected)) {
      return step;
    }
  }
  return null;
}

/** What the QR code says. */
export function totpUri(secret: string, account: string): string {
  const label = `${ISSUER}:${account}`;
  const params = new URLSearchParams({ secret, issuer: ISSUER });
  return `otpauth://totp/${encodeURIComponent(label)}?${params}`;
}
