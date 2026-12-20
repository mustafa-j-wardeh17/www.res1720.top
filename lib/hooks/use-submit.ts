"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Failure, Result } from "@/lib/actions/result";

type Success<T extends Result> = Exclude<T, Failure>;

/**
 * Runs a server action: the busy state, the translated error, and what to do
 * when it worked.
 *
 *     const { submit, busy, error } = useSubmit();
 *     submit(() => createUser(values), () => router.push("/dashboard/users"));
 *
 * Pass `onField` to show errors that belong to one input beside it.
 */
export function useSubmit(onField?: (field: string, message: string) => void) {
  const t = useTranslations("admin.errors");
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function submit<T extends Result>(
    action: () => Promise<T>,
    onDone?: (result: Success<T>) => void,
  ) {
    setError(undefined);
    startTransition(async () => {
      try {
        // Nothing comes back when the action moved on to another page.
        const result = (await action()) as T | undefined;
        if (!result) return;
        if (result.error === undefined) onDone?.(result as Success<T>);
        else if (result.field && onField)
          onField(result.field, t(result.error));
        else setError(t(result.error));
      } catch (failure) {
        // Redirects travel as errors; let Next have its own back.
        unstable_rethrow(failure);
        setError(t("server"));
      }
    });
  }

  return { submit, busy, error };
}
