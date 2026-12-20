import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./lib/security";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  devIndicators: false,

  // Where `next build` writes and `next start` reads. Overridable so a new
  // release can be built beside the running one and swapped in afterwards,
  // instead of rebuilding .next under a live server.
  distDir: process.env.NEXT_DIST_DIR || ".next",

  // No "X-Powered-By: Next.js": it only tells scanners what to try.
  poweredByHeader: false,

  images: {
    // Everything comes from this site: /public, and the photos added in the
    // console under /uploaded-images (lib/uploads.ts). Moving those to a CDN
    // means adding its host here *and* to `img-src` in lib/security.ts — they
    // are two halves of the same permission.
    remotePatterns: [],
    formats: ["image/avif", "image/webp"],
  },

  // Static hardening headers on every route. The Content-Security-Policy itself
  // is set per-document in proxy.ts because it needs a per-request nonce; both
  // read from lib/security.ts so no header is ever emitted twice.
  async headers() {
    return [{ source: "/(.*)", headers: SECURITY_HEADERS }];
  },
};

export default withNextIntl(nextConfig);
