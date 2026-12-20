import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { SESSION_COOKIE } from "./lib/auth/cookies";
import { buildContentSecurityPolicy } from "./lib/security";
import { PWA_LAUNCH_HEADER, isPwaLaunch } from "./lib/pwa";
import { clientIp, hit, limitHeaders, type PolicyName } from "./lib/rate-limit";

const handleI18n = createMiddleware(routing);

const CONSOLE = new RegExp(
  `^/(${routing.locales.join("|")})(/dashboard(?:/.*)?)$`,
);

/**
 * Sends anyone without a session cookie to the sign-in screen, remembering
 * where they were going.
 *
 * A courtesy, not the lock: it only looks at whether the cookie exists. Whether
 * it is worth anything, and what its owner may do, is checked against the
 * database by the guards in lib/auth/session.ts, on every page and action.
 */
function signInFirst(request: NextRequest): URL | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const [, locale, path] = request.nextUrl.pathname.match(CONSOLE) ?? [];
  if (!path || request.cookies.has(SESSION_COOKIE)) return null;

  const url = new URL(`/${locale}/auth/login`, request.url);
  if (path !== "/dashboard") {
    url.searchParams.set("next", path + request.nextUrl.search);
  }
  return url;
}

/**
 * Which flood limit a request counts against (lib/rate-limit.ts), or null for
 * none. Per visitor address. The form-specific limits (contact, newsletter,
 * orders, sign-in…) sit behind this one, inside each action.
 */
function floodPolicy(request: NextRequest): PolicyName | null {
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/")) {
    // Bearer-protected and called by the server's own scheduler.
    if (path.startsWith("/api/cron/")) return null;
    if (path.startsWith("/api/payments/lahza/webhook")) return "webhook";
    if (path === "/api/uploads") return "upload";
    return "api";
  }
  // Every form and button that changes something is a server action: a POST
  // that names the action in this header.
  if (request.method === "POST" || request.headers.has("next-action")) {
    return "action";
  }
  return "page";
}

function tooMany(request: NextRequest): NextResponse | null {
  const policy = floodPolicy(request);
  if (!policy) return null;
  const verdict = hit(policy, clientIp((name) => request.headers.get(name)));
  if (verdict.ok) return null;
  const api = request.nextUrl.pathname.startsWith("/api/");
  return new NextResponse(
    api
      ? JSON.stringify({ error: "throttled" })
      : "Too many requests. Please wait a moment and try again.",
    {
      status: 429,
      headers: {
        ...limitHeaders(verdict),
        "Content-Type": api ? "application/json" : "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

export function proxy(request: NextRequest) {
  const refused = tooMany(request);
  if (refused) return refused;

  // API routes only pass through for the limit above: no locale, no document.
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();

  const signIn = signInFirst(request);
  if (signIn) return NextResponse.redirect(signIn);

  // Fresh, unpredictable nonce per request.
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildContentSecurityPolicy(nonce);

  // Next.js reads the nonce from the *request* CSP header during SSR and stamps
  // it onto every framework/bundle/inline <script> and <style> it emits.
  // next-intl forwards request headers into the render (`new Headers(request.headers)`
  // internally), so mutating them here is what carries the nonce through.
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);

  // An installed app launching from its `start_url`. Turned into a header here
  // because the site layout decides whether to render the intro curtain, and
  // layouts are handed `params` but never `searchParams`. See lib/pwa.ts for
  // why an installed app cannot rely on the session cookie alone.
  if (isPwaLaunch(request.nextUrl)) {
    request.headers.set(PWA_LAUNCH_HEADER, "1");
  }

  // Let next-intl resolve the locale, then stamp the CSP on the response too so
  // the browser actually enforces it. Every HTML document flows through here.
  const response = handleI18n(request);
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Every HTML document, but not build output or static files, and every API
  // route (for the flood limit only). Prefetches are skipped: they never
  // render a document, so they need no nonce, and Next sends many at once.
  matcher: [
    "/api/:path*",
    {
      source: "/((?!api|_next|_vercel|.*\\..*).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
