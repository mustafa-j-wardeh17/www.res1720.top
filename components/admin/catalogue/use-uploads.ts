"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Photo } from "@/lib/schemas/catalogue";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/upload-rules";

/** A photo on its way to the server. `src` is a preview from this computer. */
export interface Sending {
  src: string;
  percent: number;
  /** Which of the form's photos it will be, where there is more than one. */
  target?: string;
}

/** What `/api/uploads` can answer, as keys of `admin.errors`. */
const REFUSALS = ["imageType", "imageSize", "signedOut", "forbidden"] as const;
type Refusal = (typeof REFUSALS)[number] | "server";

/**
 * What a refusal means when it did not come from our route. In production a
 * web server stands in front of the site (nginx, Caddy…) and turns a file it
 * finds too big away itself, with a page of its own instead of our answer.
 */
const BY_STATUS: Partial<Record<number, Refusal>> = {
  401: "signedOut",
  403: "forbidden",
  413: "imageSize",
  415: "imageType",
};

/**
 * Long enough for a slow connection and for the server to finish re-drawing a
 * big photo (a few seconds); short enough that a dead one does not hang.
 */
const GIVE_UP_AFTER = 3 * 60 * 1000;

/** Posts one file. `fetch` cannot say how far along it is; this can. */
function send(
  request: XMLHttpRequest,
  file: File,
  onProgress: (percent: number) => void,
) {
  return new Promise<string>((resolve, reject: (reason: Refusal) => void) => {
    request.upload.onprogress = ({ loaded, total }) =>
      onProgress(Math.round((loaded / total) * 100));
    request.onload = () => {
      if (request.response?.upload) return resolve(request.response.upload);
      const error = request.response?.error;
      reject(
        REFUSALS.includes(error)
          ? error
          : (BY_STATUS[request.status] ?? "server"),
      );
    };
    request.onerror = request.onabort = request.ontimeout = () =>
      reject("server");
    request.open("POST", "/api/uploads");
    request.responseType = "json";
    request.timeout = GIVE_UP_AFTER;
    request.setRequestHeader("Content-Type", file.type);
    request.send(file);
  });
}

/**
 * Uploads photos the moment they are chosen, one after the other so they arrive
 * in the order they were picked. Each lands in `onUploaded`; saving the form is
 * what keeps it. Leaving the page stops whatever is still on its way.
 */
export function useUploads(
  onUploaded: (photo: Photo, target?: string) => void,
) {
  const t = useTranslations("admin.errors");
  const [sending, setSending] = useState<Sending[]>([]);
  const [problem, setProblem] = useState<string>();
  const [problemAt, setProblemAt] = useState<string>();
  const page = useRef({
    left: false,
    previews: [] as string[],
    requests: new Set<XMLHttpRequest>(),
  });

  useEffect(() => {
    const { current } = page;
    current.left = false;
    return () => {
      current.left = true;
      current.requests.forEach((request) => request.abort());
      current.previews.splice(0).forEach((src) => URL.revokeObjectURL(src));
    };
  }, []);

  async function upload(files: File[], target?: string) {
    const { current } = page;
    setProblem(undefined);
    setProblemAt(target);

    const queue = files.flatMap((file) => {
      const refusal: Refusal | null = !IMAGE_TYPES.includes(file.type)
        ? "imageType"
        : file.size > MAX_IMAGE_BYTES
          ? "imageSize"
          : null;
      if (refusal) {
        setProblem(t(refusal, { name: file.name }));
        return [];
      }
      return { file, src: URL.createObjectURL(file) };
    });
    current.previews.push(...queue.map(({ src }) => src));
    setSending((list) => [
      ...list,
      ...queue.map(({ src }) => ({ src, percent: 0, target })),
    ]);

    for (const { file, src } of queue) {
      if (current.left) return;
      const request = new XMLHttpRequest();
      current.requests.add(request);
      try {
        const name = await send(request, file, (percent) =>
          setSending((list) =>
            list.map((item) =>
              item.src === src ? { ...item, percent } : item,
            ),
          ),
        );
        if (!current.left) onUploaded({ src, upload: name }, target);
      } catch (refusal) {
        setProblemAt(target);
        setProblem(t(refusal as Refusal, { name: file.name }));
      }
      current.requests.delete(request);
      setSending((list) => list.filter((item) => item.src !== src));
    }
  }

  return { upload, sending, problem, problemAt, setProblem };
}
