import { NextResponse, type NextRequest } from "next/server";
import { requestBaseUrl } from "@/lib/auth/request";
import { checkReference, orderPath } from "@/lib/orders/payments";

/**
 * Where Lahza sends the customer back, with `?reference=`. Arriving here proves
 * nothing, so the payment is checked with Lahza before the customer is shown
 * their order. When Lahza does not answer in time the order's page keeps
 * asking, and the background check settles it later in any case.
 */
export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? "";
  const base = await requestBaseUrl();
  const home = new URL("/", base);
  if (!/^SF-\d+-[a-f0-9]{12}$/.test(reference)) {
    return NextResponse.redirect(home, 303);
  }
  const attempt = await checkReference(reference);
  if (!attempt) return NextResponse.redirect(home, 303);

  const target = new URL(orderPath(attempt.order), base);
  target.searchParams.set("from", "payment");
  const response = NextResponse.redirect(target, 303);
  // The order's link is a secret. Other sites never see it: the site-wide
  // Referrer-Policy (lib/security.ts) only ever sends them the origin.
  response.headers.set("Cache-Control", "no-store");
  return response;
}
