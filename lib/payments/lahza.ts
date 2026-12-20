import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lahza, the card company: https://docs.lahza.io and https://api-docs.lahza.io.
 *
 * Only three things are used: open a payment page for an amount, ask how a
 * payment went, and check that a webhook came from Lahza. Nothing here touches
 * the database; lib/orders/payments.ts decides what an answer means for an
 * order. Every call has a time limit: a slow card company must never hold a
 * customer's order, or the kitchen's console, hostage.
 *
 * Learned from the test API (December 2026), beyond the documentation:
 *   - `email` is optional.
 *   - An unfinished payment verifies as "abandoned", and stays that way until
 *     the customer pays on the same page; then it turns into "success".
 *   - `amount` comes back as a string of agorot.
 *   - A reference is not refused when it is used again, so every attempt must
 *     bring a new one (lib/orders/payments.ts does).
 *   - A wrong key is HTTP 400 "Invalid Key", an unknown reference 404.
 */

const API = "https://api.lahza.io";
const TIME_LIMIT = 15_000;

export type LahzaFailure =
  /** No answer: the network, or Lahza is down. Try again later. */
  | "unreachable"
  /** The key was refused. */
  | "key"
  /** Lahza said no to the request itself. */
  | "rejected";

export class LahzaError extends Error {
  constructor(
    readonly reason: LahzaFailure,
    message: string,
  ) {
    super(`Lahza: ${reason}: ${message}`);
  }
}

/** A key's shape, before anything is sent with it. */
export const SECRET_KEY = /^sk_(test|live)_[A-Za-z0-9]{8,200}$/;
export const PUBLIC_KEY = /^pk_(test|live)_[A-Za-z0-9]{8,200}$/;

/** "test" or "live", from the key's own prefix. */
export const keyMode = (key: string) =>
  key.startsWith("sk_live_") || key.startsWith("pk_live_") ? "live" : "test";

interface Answer {
  status: number;
  body: {
    status?: boolean;
    message?: string;
    data?: Record<string, unknown>;
  } | null;
}

async function call(
  secret: string,
  method: "GET" | "POST",
  path: string,
  body?: object,
): Promise<Answer> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secret}`,
        Accept: "application/json",
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(TIME_LIMIT),
    });
  } catch (error) {
    throw new LahzaError("unreachable", String(error));
  }
  const text = await response.text();
  let parsed: Answer["body"] = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    // An HTML error page from something in front of Lahza.
  }
  if (response.status >= 500 || (!parsed && response.status !== 404)) {
    throw new LahzaError(
      "unreachable",
      `HTTP ${response.status} ${text.slice(0, 120)}`,
    );
  }
  if (
    response.status === 401 ||
    (response.status === 400 && /invalid key/i.test(parsed?.message ?? ""))
  ) {
    throw new LahzaError("key", parsed?.message ?? `HTTP ${response.status}`);
  }
  return { status: response.status, body: parsed };
}

export interface NewPayment {
  /** Agorot. */
  amount: number;
  /** Ours, new for every attempt. Letters, digits, `-`, `.` and `=` only. */
  reference: string;
  /** Lahza adds `?reference=…` to it. */
  callbackUrl: string;
  /** Where Lahza's "cancel" goes. */
  cancelUrl: string;
  mobile: string;
  firstName: string;
  lastName: string;
  metadata: Record<string, string | number>;
}

/** Opens a payment page and returns its address. */
export async function startPayment(
  secret: string,
  payment: NewPayment,
): Promise<{ url: string; accessCode: string }> {
  const { status, body } = await call(
    secret,
    "POST",
    "/transaction/initialize",
    {
      amount: String(payment.amount),
      currency: "ILS",
      reference: payment.reference,
      callback_url: payment.callbackUrl,
      mobile: payment.mobile,
      first_name: payment.firstName,
      last_name: payment.lastName,
      metadata: JSON.stringify({
        ...payment.metadata,
        cancel_action: payment.cancelUrl,
      }),
    },
  );
  const url = body?.data?.authorization_url;
  if (status !== 200 || !body?.status || typeof url !== "string") {
    throw new LahzaError("rejected", body?.message ?? `HTTP ${status}`);
  }
  // Only ever send a customer to Lahza's own pages.
  if (!/^https:\/\/([a-z0-9-]+\.)*lahza\.io\//.test(url)) {
    throw new LahzaError("rejected", `Unexpected payment page: ${url}`);
  }
  return { url, accessCode: String(body.data?.access_code ?? "") };
}

export type Verification =
  | {
      state: "success";
      /** Agorot. */
      amount: number;
      currency: string;
      providerId: string | null;
      paidAt: Date | null;
      gatewayResponse: string | null;
      channel: string | null;
      cardBrand: string | null;
      cardLast4: string | null;
    }
  | {
      /** "failed" is not final: the customer can try another card on the same page. */
      state: "failed" | "pending";
      providerId: string | null;
      gatewayResponse: string | null;
    }
  /** Lahza has never heard of the reference. */
  | { state: "missing" };

const text = (value: unknown, max: number) =>
  typeof value === "string" && value ? value.slice(0, max) : null;

/** Asks Lahza how one payment went. Never trust anything else for this. */
export async function verifyPayment(
  secret: string,
  reference: string,
): Promise<Verification> {
  const { status, body } = await call(
    secret,
    "GET",
    `/transaction/verify/${encodeURIComponent(reference)}`,
  );
  if (status === 404) return { state: "missing" };
  const data = body?.data;
  if (status !== 200 || !body?.status || !data) {
    throw new LahzaError("rejected", body?.message ?? `HTTP ${status}`);
  }
  // Lahza answers about the reference it was asked about, or about nothing.
  if (data.reference !== reference) {
    throw new LahzaError("rejected", "Answer for another reference");
  }

  const providerId = text(String(data.id ?? ""), 40);
  const gatewayResponse = text(data.gateway_response, 160);
  const outcome = String(data.status ?? "").toLowerCase();

  if (outcome === "success") {
    const auth = (data.authorization ?? {}) as Record<string, unknown>;
    const paid = data.paidAt ?? data.paid_at ?? data.transaction_date;
    const paidAt = typeof paid === "string" ? new Date(paid) : null;
    const amount = Number(data.amount);
    return {
      state: "success",
      amount: Number.isInteger(amount) ? amount : NaN,
      currency: String(data.currency ?? "").toUpperCase(),
      providerId,
      paidAt: paidAt && !Number.isNaN(paidAt.getTime()) ? paidAt : null,
      gatewayResponse,
      channel: text(data.channel, 30),
      cardBrand: text(data.card_type ?? auth.brand ?? auth.card_type, 30),
      cardLast4: text(data.card_last4 ?? auth.last4, 4),
    };
  }
  if (["failed", "declined", "reversed"].includes(outcome)) {
    return { state: "failed", providerId, gatewayResponse };
  }
  // "abandoned", "pending", "ongoing", "processing", … — not decided yet.
  return { state: "pending", providerId, gatewayResponse };
}

/**
 * Whether Lahza takes this key. Asks about a reference that cannot exist:
 * a good key gets "not found", a bad one "invalid key".
 */
export async function checkKey(
  secret: string,
): Promise<"ok" | LahzaFailure> {
  try {
    await verifyPayment(secret, `KEY-CHECK-${Date.now()}`);
    return "ok";
  } catch (error) {
    return error instanceof LahzaError ? error.reason : "unreachable";
  }
}

/**
 * Whether a webhook came from Lahza: `x-lahza-signature` is an HMAC of the raw
 * body with the secret key. The documentation's own examples disagree on
 * SHA-256 or SHA-512, and hex or Base64, so each is accepted. Either way the
 * webhook only says "go and look": the payment itself is always checked with
 * `verifyPayment` before anything changes.
 */
export function signatureValid(
  rawBody: string,
  signature: string | null,
  secret: string,
): boolean {
  if (!signature) return false;
  return (["sha256", "sha512"] as const).some((algorithm) =>
    (["hex", "base64"] as const).some((encoding) => {
      const given = Buffer.from(
        encoding === "hex" ? signature.trim().toLowerCase() : signature.trim(),
      );
      const expected = Buffer.from(
        createHmac(algorithm, secret).update(rawBody).digest(encoding),
      );
      return (
        expected.length === given.length && timingSafeEqual(expected, given)
      );
    }),
  );
}
