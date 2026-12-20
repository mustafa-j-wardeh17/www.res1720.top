import type { NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { getPageContent, isSitePage } from "@/lib/data/pages";

/**
 * GET /api/pages/:page?locale=ar|en
 *
 * The visible sections of one page in one language — the same data the
 * storefront renders. The pages themselves call `getPageContent()` directly
 * rather than fetching this URL: they already run on the server, and a round
 * trip to ourselves would only add latency.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ page: string }> },
) {
  const { page } = await params;
  if (!isSitePage(page)) {
    return Response.json({ error: "Unknown page." }, { status: 404 });
  }

  const locale =
    request.nextUrl.searchParams.get("locale") ?? routing.defaultLocale;
  if (!hasLocale(routing.locales, locale)) {
    return Response.json({ error: "Unknown locale." }, { status: 400 });
  }

  return Response.json({
    page,
    locale,
    sections: await getPageContent(page, locale),
  });
}
