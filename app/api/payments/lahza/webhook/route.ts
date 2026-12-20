import { NextResponse, type NextRequest } from "next/server";
import { signatureValid } from "@/lib/payments/lahza";
import { checkReference } from "@/lib/orders/payments";
import { paymentKeys, readOrderSettings } from "@/lib/orders/rules";

/**
 * Lahza's webhook: Settings → Webhooks in Lahza's dashboard, pointed at
 * https://<the site>/api/payments/lahza/webhook.
 *
 * The signature keeps strangers out, and the event is then checked with Lahza
 * all the same, so a replayed or invented event can change nothing. Lahza
 * keeps sending until it gets a 200, for three days: when the database is
 * down (a power cut) the answer is a 500, and the event comes again.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 100_000) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  const { secret } = paymentKeys(await readOrderSettings());
  if (
    !secret ||
    !signatureValid(raw, request.headers.get("x-lahza-signature"), secret)
  ) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let event: { event?: unknown; data?: { reference?: unknown } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const reference = event.data?.reference;
  if (typeof reference === "string" && reference.startsWith("SF-")) {
    try {
      await checkReference(reference);
    } catch (error) {
      console.error("Lahza webhook:", error);
      return NextResponse.json({ ok: false }, { status: 500 });
    }
  }
  // Refund events and references that are not ours need nothing.
  return NextResponse.json({ ok: true });
}
