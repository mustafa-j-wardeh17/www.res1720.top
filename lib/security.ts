// ════════════════════════════════════════════════════════════════════════════
//  SECURITY HEADERS — single source of truth (imported by next.config.ts + proxy.ts)
// ════════════════════════════════════════════════════════════════════════════
//
//  Responsibilities are split so no header is ever emitted twice with
//  conflicting values:
//    • proxy.ts       → Content-Security-Policy. Per-request, needs a fresh
//                       nonce, and only matters on HTML documents — all of
//                       which flow through the next-intl proxy.
//    • next.config.ts → the static transport/hardening headers, on every route.
//
//  ── Why this policy is strict on BOTH scripts and styles ──────────────────
//
//  script-src: `'nonce-<rnd>' 'strict-dynamic'`. This is Google's "strict CSP"
//    shape — modern browsers trust only scripts carrying the nonce plus
//    whatever those scripts load, and ignore the host-list fallback entirely.
//    Next.js reads the nonce off the request CSP header during SSR and stamps
//    it onto every framework/bundle/inline script it emits, so nothing needs to
//    be nonced by hand.
//
//  style-src: `'self' 'nonce-<rnd>'` in production — NO 'unsafe-inline'. The UI
//    was built without a single `style=` attribute: everything static is a
//    Tailwind class or a class in app/globals.css, and the handful of genuinely
//    dynamic values (scroll progress, drawer transform, meter widths, nav-pill
//    geometry) are written as CSS custom properties through the CSSOM in
//    lib/hooks/use-style-vars.ts, which CSP does not govern. Next's own
//    injected <style> tags — next/font faces and route CSS — receive the nonce
//    automatically. In development 'unsafe-inline' is required because the dev
//    server hot-injects unnonced style tags; the production build is clean.
//
//  Both directives depend on DYNAMIC rendering: a nonce can only be minted per
//  request, so every page opts in via `export const dynamic = 'force-dynamic'`
//  in app/[locale]/layout.tsx.
//
//  img-src 'self' data: blob: — next/image serves optimised bytes same-origin;
//    data:/blob: cover inline SVG data URIs and future admin upload previews.
//  font-src 'self'            — next/font self-hosts Modak, Lalezar and Baloo.
//  connect-src 'self'         — no third-party telemetry; dev adds the HMR socket.

const isDev = process.env.NODE_ENV === "development";

/**
 * The one inline style attribute the app cannot author away: `next/image`
 * stamps `style="color:transparent"` onto every optimised <img> so alt text is
 * invisible while the bytes load.
 *
 * Rather than reopening `'unsafe-inline'` for the whole document, we allow that
 * exact declaration by hash. `'unsafe-hashes'` is what makes a hash apply to a
 * style *attribute* rather than a <style> element; together they permit this
 * one string and nothing else. Re-run the hash if a Next upgrade changes the
 * declaration — the symptom is alt text flashing in ink instead of clear.
 */
const NEXT_IMAGE_STYLE_HASH = "'sha256-zlqnbDt84zf1iSefLU/ImC54isoprH/MRiVZGskwexk='";

/**
 * Build the Content-Security-Policy header value for a single request.
 * @param nonce base64 nonce, freshly generated per request in proxy.ts.
 */
export function buildContentSecurityPolicy(nonce: string): string {
  return [
    `default-src 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    // Strict CSP. 'unsafe-eval' is dev-only: React uses eval there to rebuild
    // server error stacks in the browser.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // No authored inline styles ship in production — see the note above. The
    // lone exception is next/image's `color:transparent`, allowed by hash.
    `style-src 'self' ${
      isDev
        ? "'unsafe-inline'"
        : `'nonce-${nonce}' 'unsafe-hashes' ${NEXT_IMAGE_STYLE_HASH}`
    }`,
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    `worker-src 'self' blob:`,
    `frame-src 'none'`,
    `media-src 'self'`,
    `manifest-src 'self'`,
    // Skipped in dev — it would try to upgrade http://localhost subresources.
    ...(isDev ? [] : [`upgrade-insecure-requests`]),
  ].join("; ");
}

/** Static hardening headers applied to every route from next.config.ts headers(). */
export const SECURITY_HEADERS: { key: string; value: string }[] = [
  // Clickjacking (legacy sibling of CSP frame-ancestors 'none').
  { key: "X-Frame-Options", value: "DENY" },
  // Block MIME-type sniffing.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Don't leak full URLs to cross-origin destinations.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Deny powerful features the site does not use.
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=()",
  },
  // Isolate the browsing context group.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // Force HTTPS for two years incl. subdomains (ignored by browsers over http).
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];
