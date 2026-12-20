import { subscriberFromLink, unsubscribe } from "@/lib/mailing";

/**
 * POST /api/newsletter/unsubscribe?s=<id>&t=<token>
 *
 * The one-click unsubscribe of RFC 8058, named in every newsletter's
 * `List-Unsubscribe` header: Gmail's and Yahoo's own "Unsubscribe" button
 * posts here, with no page and no cookie. Throttled by proxy.ts.
 *
 * A GET (someone pasting the link) goes to the page with the button instead:
 * link scanners open every URL in an email, and must not unsubscribe anyone.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const row = await subscriberFromLink(url.searchParams.get("s"), url.searchParams.get("t"));
  if (!row) return new Response("Unknown link", { status: 404 });
  await unsubscribe(row.id);
  return new Response("Unsubscribed", { status: 200 });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const row = await subscriberFromLink(url.searchParams.get("s"), url.searchParams.get("t"));
  const page = new URL(`/${row?.locale === "en" ? "en" : "ar"}/unsubscribe`, url);
  for (const key of ["s", "t"]) {
    const value = url.searchParams.get(key);
    if (value) page.searchParams.set(key, value.slice(0, 64));
  }
  return Response.redirect(page, 303);
}
