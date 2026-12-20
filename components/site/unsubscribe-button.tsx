"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { leaveNewsletter } from "@/lib/actions/newsletter";

/** The one button on /unsubscribe. A POST, so link scanners never press it. */
export function UnsubscribeButton({ id, token }: { id: string; token: string }) {
  const t = useTranslations("unsubscribe");
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const [pending, start] = useTransition();

  if (state === "done") {
    return (
      <p role="status" className="rounded-[20px] border-4 border-ox bg-yolk px-5 py-4 text-[14px] font-extrabold tracking-[0.1em] text-ox">
        {t("done")}
      </p>
    );
  }

  return (
    <div className="grid justify-items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await leaveNewsletter(id, token);
            setState(result.ok ? "done" : "failed");
          })
        }
        className="btn btn-lg bg-ox text-cream sh-6 btn-lift disabled:opacity-60"
      >
        {pending ? t("working") : t("button")}
      </button>
      {state === "failed" && (
        <p role="alert" className="text-[14px] font-bold text-red">
          {t("failed")}
        </p>
      )}
    </div>
  );
}
