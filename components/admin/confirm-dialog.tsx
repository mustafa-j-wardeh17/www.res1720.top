"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { FormAlert } from "@/components/ui/field";

/**
 * "Are you sure?" for things that cannot be undone. A native modal `<dialog>`,
 * so Escape, focus and the page behind it are the browser's job. Render it only
 * while it is open.
 */
export function ConfirmDialog({
  title,
  body,
  action,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  body: string;
  /** The words on the red button: what will happen, not "OK". */
  action: string;
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("admin.c");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onClose={onClose}
      className="m-auto w-[min(460px,calc(100vw-32px))] rounded-3xl border-4 border-ox bg-cream2 p-[clamp(20px,4vw,28px)] text-ink sh-7 backdrop:bg-ox/60"
    >
      <h2
        id="confirm-title"
        className="display text-[28px] leading-none text-ox"
      >
        {title}
      </h2>
      <p
        id="confirm-body"
        className="mt-3 text-[14px] leading-relaxed font-semibold text-body"
      >
        {body}
      </p>
      {error && (
        <div className="mt-4">
          <FormAlert message={error} />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2.5">
        {/* First, so it is what Enter lands on. */}
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="btn btn-sm bg-cream text-ox sh-4 hover:bg-white"
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="btn btn-sm bg-red text-white sh-4 hover:bg-ox disabled:opacity-70"
        >
          {action}
        </button>
      </div>
    </dialog>
  );
}
