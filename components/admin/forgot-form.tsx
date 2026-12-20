"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { requestReset } from "@/lib/actions/auth";
import { useSubmit } from "@/lib/hooks/use-submit";
import { forgotSchema, type ForgotValues } from "@/lib/schemas/admin";
import { cn } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import { AuthHead } from "./auth-frame";
import { SubmitButton } from "./submit-button";

/**
 * Step one of the reset flow: whose password? Moves on to the code screen
 * whether or not the account exists, so it cannot be used to find out.
 */
export function ForgotForm() {
  const t = useTranslations("admin.auth");
  const tv = useTranslations("admin.validation");
  const { submit, busy, error } = useSubmit();

  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema(tv)),
    mode: "onTouched",
    defaultValues: { reset: "" },
  });

  const notes = t.raw("fpNotes") as string[];

  return (
    <div className="animate-[popUp_0.45s_cubic-bezier(0.2,1,0.3,1)_both]">
      <AuthHead
        back={{ href: "/auth/login", label: t("fpBack") }}
        title={t("fpT")}
        subtitle={t("fpSub")}
      />

      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          submit(() => requestReset(values)),
        )}
        className="grid gap-3.5"
      >
        <Field
          label={t("fpField")}
          labelClassName="text-[11.5px] tracking-[0.2em]"
          error={form.formState.errors.reset?.message}
        >
          {(props) => (
            <input
              {...props}
              {...form.register("reset")}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              className={cn(props.className, "sh-4 shc-soft")}
            />
          )}
        </Field>

        <FormAlert message={error} />

        <SubmitButton
          busy={busy}
          busyLabel={t("sending")}
          className="btn-lg bg-ox text-cream sh-6 shc-yolk hover:bg-red"
        >
          {t("fpSend")}
        </SubmitButton>

        <ul className="grid gap-2 rounded-2xl border-[3px] border-dashed border-ox bg-cream2 px-4 pt-3.5 pb-[11px]">
          {notes.map((note) => (
            <li
              key={note}
              className="flex items-start gap-2.5 text-[12.5px] leading-normal font-semibold text-body"
            >
              <span
                aria-hidden
                className="mt-[5px] size-[7px] flex-none rounded-full bg-red"
              />
              {note}
            </li>
          ))}
        </ul>
      </form>
    </div>
  );
}
