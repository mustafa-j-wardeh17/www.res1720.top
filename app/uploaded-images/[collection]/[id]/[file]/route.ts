import { openUpload } from "@/lib/uploads";

/**
 * GET /uploaded-images/products/12/….webp
 *
 * A route rather than the `public/` folder, because Next.js only serves what
 * was in `public/` when the site was built. `next/image` reads from here and
 * sends visitors a smaller copy; nobody has to fetch the original.
 *
 * The file is streamed, not read into memory, and a browser that already has
 * it gets a bodiless 304.
 */
export async function GET(request: Request) {
  const photo = await openUpload(new URL(request.url).pathname);
  if (!photo) return new Response(null, { status: 404 });

  const headers = {
    "Content-Type": "image/webp",
    // Safe to keep for good: a changed photo has a new address.
    "Cache-Control": "public, max-age=31536000, immutable",
    ETag: photo.etag,
  };

  if (request.headers.get("if-none-match") === photo.etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(photo.open(), {
    headers: { ...headers, "Content-Length": String(photo.size) },
  });
}
