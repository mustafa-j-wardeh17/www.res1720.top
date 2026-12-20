import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  copyFile,
  mkdir,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import sharp from "sharp";

/**
 * Photos added in the console, on this server's own disk.
 *
 *     uploaded-images/
 *       products/<product id>/<random>.webp
 *       categories/<category id>/<random>.webp
 *       pages/<section id>/<random>.webp
 *       .incoming/<random>.webp          chosen in a form, not saved yet
 *
 * A photo is uploaded the moment it is chosen, into `.incoming`, and copied
 * into its owner's folder when the form is saved. So a product's folder only
 * ever holds that product's photos, pressing Cancel leaves nothing behind, and
 * a new product, which has no id until it is saved, needs no special case.
 *
 * Every file gets a name that is never used twice: replacing a photo changes
 * its address, so browsers can keep each one for good. And a file only ever
 * appears under its name whole: it is written beside it first, then renamed,
 * so a crash or a full disk halfway through never leaves half a photo behind.
 *
 * Server code only. No `server-only` marker, because the seed uses it too.
 */

/** Also the start of the address they are served from, and stored under. */
const FOLDER = "uploaded-images";

/** Read when needed: the seed loads its .env after this file. */
const root = () =>
  process.env.UPLOADS_DIR
    ? path.resolve(/* turbopackIgnore: true */ process.env.UPLOADS_DIR)
    : path.join(/* turbopackIgnore: true */ process.cwd(), FOLDER);

const incoming = (file = "") => path.join(root(), ".incoming", file);

const COLLECTIONS = ["products", "categories", "pages"] as const;
export type Collection = (typeof COLLECTIONS)[number];

const NAME = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const folderOf = (collection: Collection, id: number) =>
  path.join(root(), collection, String(id));

/* ── Re-drawing ──────────────────────────────────────────────────────────── */

/**
 * The longest side a photo is kept at. Bigger than anywhere the site shows one,
 * even on a sharp screen (the widest is about 1,300 real pixels), and the size
 * WordPress settles on too. Anything beyond it only ever cost disk and time.
 */
const MAX_SIDE = 2560;

/** What a picture may really be, whatever the request said it was. */
const FORMATS = new Set(["jpeg", "png", "webp", "heif"]);

/**
 * Re-draws a picture as WebP, the right way up and at most 2560px on its long
 * side, without losing anything that was in it:
 *
 * - One that arrived lossless (PNG, or a lossless WebP) stays lossless: every
 *   pixel the same, in a file a third to two thirds smaller than the PNG.
 * - A photo that was already compressed (JPEG, lossy WebP, AVIF) is written at
 *   WebP's top quality, 100, keeping its colour at full resolution. Lossless
 *   would only copy its existing compression faithfully, at twice the size.
 *
 * Visitors never download this file: next/image sends each screen a copy at
 * the size it needs. This is the master those copies are made from.
 *
 * Only pixels survive: no camera data, no location, and nothing that was
 * hiding in a file that merely called itself a picture. Null if it is not one.
 */
export async function toWebp(bytes: Uint8Array): Promise<Buffer | null> {
  return inTurn(async () => {
    try {
      const image = sharp(bytes, { limitInputPixels: 60_000_000 });
      const { format } = await image.metadata();
      if (!format || !FORMATS.has(format)) return null;

      const lossless =
        format === "png" || (format === "webp" && isLosslessWebp(bytes));
      return await image
        .rotate()
        .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
        .webp(
          lossless
            ? { lossless: true }
            : { quality: 100, alphaQuality: 100, smartSubsample: true },
        )
        .toBuffer();
    } catch {
      return null;
    }
  });
}

/**
 * A WebP keeps its picture in a `VP8L` chunk when it is lossless and a `VP8 `
 * one when it is not; an extended file (`VP8X`) lists other chunks first.
 */
function isLosslessWebp(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) =>
    String.fromCharCode(...bytes.subarray(at, at + 4));
  for (let at = 12; at + 8 <= bytes.length; ) {
    const chunk = tag(at);
    if (chunk === "VP8L") return true;
    if (chunk === "VP8 ") return false;
    const size = view.getUint32(at + 4, true);
    at += 8 + size + (size % 2);
  }
  return false;
}

/**
 * How many pictures are re-drawn at once. A big one takes a few seconds and a
 * few hundred MB, and a product can arrive with eight: a small server takes
 * them in turn instead of running out of memory.
 */
const AT_ONCE = 2;
let drawing = 0;
const queue: Array<() => void> = [];

async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (drawing < AT_ONCE) drawing++;
  // A finished one hands its place straight to the next in line.
  else await new Promise<void>((go) => queue.push(go));
  try {
    return await work();
  } finally {
    const next = queue.shift();
    if (next) next();
    else drawing--;
  }
}

/** Writes beside the file, then renames: the name only ever holds all of it. */
async function writeWhole(file: string, bytes: Buffer) {
  const part = `${file}.${randomUUID()}.part`;
  try {
    await writeFile(part, bytes);
    await rename(part, file);
  } catch (error) {
    await rm(part, { force: true });
    throw error;
  }
}

/* ── Waiting room ────────────────────────────────────────────────────────── */

const ABANDONED_AFTER = 24 * 60 * 60 * 1000;

/** Keeps a picture until its form is saved. Returns the name to save it by. */
export async function stageUpload(webp: Buffer): Promise<string> {
  const name = randomUUID();
  await mkdir(incoming(), { recursive: true });
  await writeWhole(incoming(`${name}.webp`), webp);
  return name;
}

/** Throws away what was chosen a day ago and never saved. */
export async function sweepStagedUploads() {
  const files = await readdir(incoming()).catch(() => []);
  for (const file of files) {
    const full = incoming(file);
    const info = await stat(full).catch(() => null);
    if (info && Date.now() - info.mtimeMs > ABANDONED_AFTER) {
      await rm(full, { force: true });
    }
  }
}

export async function forgetStagedUploads(names: string[]) {
  await Promise.all(
    names.map((name) => rm(incoming(`${name}.webp`), { force: true })),
  );
}

/* ── An owner's folder ───────────────────────────────────────────────────── */

/** A photo waited longer than a day, or never existed. */
export class UploadExpired extends Error {}

/**
 * Copies waiting photos into their owner's folder, creating it if need be, and
 * returns their addresses. Copies rather than moves, so that if the database
 * then refuses the save, pressing Save again still finds them.
 */
export async function claimUploads(
  collection: Collection,
  id: number,
  names: string[],
): Promise<string[]> {
  if (names.length === 0) return [];
  const folder = folderOf(collection, id);
  await mkdir(folder, { recursive: true });

  return Promise.all(
    names.map(async (name) => {
      if (!NAME.test(name)) throw new UploadExpired();
      const file = `${name}.webp`;
      const part = path.join(folder, `${file}.${randomUUID()}.part`);
      try {
        await copyFile(incoming(file), part);
        await rename(part, path.join(folder, file));
      } catch (error) {
        await rm(part, { force: true });
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          throw new UploadExpired();
        }
        throw error;
      }
      return `/${FOLDER}/${collection}/${id}/${file}`;
    }),
  );
}

/** Writes a picture straight into a folder. For the seed. */
export async function writeUpload(
  collection: Collection,
  id: number,
  webp: Buffer,
): Promise<string> {
  const folder = folderOf(collection, id);
  const file = `${randomUUID()}.webp`;
  await mkdir(folder, { recursive: true });
  await writeWhole(path.join(folder, file), webp);
  return `/${FOLDER}/${collection}/${id}/${file}`;
}

/** From a stored address to the file, or null if it is not one of ours. */
function locate(address: string): string | null {
  const [, folder, collection, id, file, ...rest] = address.split("/");
  const ours =
    rest.length === 0 &&
    folder === FOLDER &&
    COLLECTIONS.includes(collection as Collection) &&
    /^[1-9]\d{0,9}$/.test(id ?? "") &&
    file?.endsWith(".webp") &&
    NAME.test(file.slice(0, -5));
  return ours ? path.join(root(), collection, id, file) : null;
}

/** Windows will not delete a file while something is still reading it. */
const REMOVE = { recursive: true, force: true, maxRetries: 5 };

/**
 * Deletes photos nothing points at any more. Call it after the database has
 * agreed: a file without a row is litter, a row without a file is a hole in
 * the menu. For the same reason a failure here is logged, not thrown.
 */
export async function deleteUploads(addresses: string[]) {
  for (const file of addresses.map(locate)) {
    if (!file) continue;
    await rm(file, REMOVE).catch((error) =>
      console.error("Could not delete a photo:", error),
    );
  }
}

/** Deletes everything an owner had, with the folder itself. */
export async function deleteUploadFolder(collection: Collection, id: number) {
  await rm(folderOf(collection, id), REMOVE).catch((error) =>
    console.error("Could not delete a photo folder:", error),
  );
}

/**
 * For serving it: its size, a tag that names this exact file (its name is never
 * reused, so the name is enough), and the bytes as a stream, so a big photo
 * is never held in memory whole. Null when the address is wrong or the file
 * is gone.
 */
export async function openUpload(address: string) {
  const file = locate(address);
  if (!file) return null;
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return null;
  return {
    size: info.size,
    etag: `"${path.basename(file, ".webp")}"`,
    open: () =>
      Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>,
  };
}
