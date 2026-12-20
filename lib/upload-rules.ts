/**
 * What may be uploaded. Shared by the picker in the browser, which turns a bad
 * file away at once, and the server, which is the one that decides.
 */
export const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];
export const MAX_IMAGE_MB = 10;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

export const MAX_PRODUCT_PHOTOS = 8;
