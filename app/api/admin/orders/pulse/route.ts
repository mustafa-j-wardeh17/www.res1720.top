import { after, NextResponse } from "next/server";
import { isAllowed } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { getOrderPulse } from "@/lib/data/orders";
import { sweepSoon } from "@/lib/orders/payments";

/**
 * What the console's bell polls: how many orders wait to be accepted, and the
 * newest one, so a new order can be announced however the page was left.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAllowed(user, "orders", "read")) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  after(() => sweepSoon());
  return NextResponse.json(
    { ok: true, ...(await getOrderPulse(user.branches)) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
