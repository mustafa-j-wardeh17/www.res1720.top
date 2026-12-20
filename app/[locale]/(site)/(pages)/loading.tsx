import { PageLoader } from "@/components/ui/page-loader";

/**
 * Shown the moment a link is followed, while the server puts the next page
 * together. Every page is rendered per request (see app/[locale]/layout.tsx),
 * so without this a click looked like it had done nothing until the whole page
 * was ready. The header and footer stay where they are; the loader is a full
 * screen tall so the footer does not jump up while it waits.
 *
 * It lives in the `(pages)` group, around the real pages only, and not one
 * level up: a page under a loader is streamed, and a streamed response has
 * already said "200" by the time it could say anything else. Outside it,
 * `[...rest]` still answers a mistyped address with a real 404.
 */
export default function Loading() {
  return (
    <PageLoader className="min-h-[calc(100svh-70px)] pb-[var(--tabbar-h)] dt:min-h-[calc(100svh-96px)]" />
  );
}
