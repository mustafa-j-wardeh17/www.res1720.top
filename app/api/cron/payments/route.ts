import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sweepPayments } from "@/lib/orders/payments";

/**
 * The background payment check, for hosts that cannot run it on a timer
 * themselves (instrumentation.ts does on an ordinary server). Call it every
 * few minutes with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (
    secret.length < 16 ||
    given.length !== expected.length ||
    !timingSafeEqual(given, expected)
  ) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ...(await sweepPayments()) });
}
