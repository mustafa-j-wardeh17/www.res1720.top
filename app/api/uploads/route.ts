import { after } from "next/server";
import { isAllowed } from "@/lib/auth/permissions";
import { getCurrentUser } from "@/lib/auth/session";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/upload-rules";
import { stageUpload, sweepStagedUploads, toWebp } from "@/lib/uploads";

/**
 * POST /api/uploads — one picture, as the raw request body.
 *
 * Answers `{ upload }`, the name to save it by: the action that saves the form
 * takes it from there. A route rather than a server action, so that who
 * is asking and how much they are sending is settled before the body is read,
 * and so the form can show progress.
 */

/** The parts of the console whose forms have photos in them. */
const WITH_PHOTOS = ["products", "categories", "customization"] as const;

const refuse = (error: string, status: number) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  // Browsers always say where a POST comes from. Server actions check this by
  // themselves; a route has to ask.
  const origin = URL.parse(request.headers.get("origin") ?? "");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || origin.host !== host) {
    return refuse("forbidden", 403);
  }

  const user = await getCurrentUser();
  if (!user) return refuse("signedOut", 401);
  const mayUpload = WITH_PHOTOS.some(
    (part) => isAllowed(user, part, "write") || isAllowed(user, part, "edit"),
  );
  if (!mayUpload) return refuse("forbidden", 403);

  if (!IMAGE_TYPES.includes(request.headers.get("content-type") ?? "")) {
    return refuse("imageType", 415);
  }
  const length = Number(request.headers.get("content-length"));
  if (!length) return refuse("imageType", 411);
  if (length > MAX_IMAGE_BYTES) return refuse("imageSize", 413);

  const webp = await toWebp(new Uint8Array(await request.arrayBuffer()));
  if (!webp) return refuse("imageType", 415);

  after(sweepStagedUploads);
  return Response.json({ upload: await stageUpload(webp) });
}
