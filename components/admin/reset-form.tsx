"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { resetPassword } from "@/lib/actions/auth";
import { useSubmit } from "@/lib/hooks/use-submit";
import { resetSchema, type ResetValues } from "@/lib/schemas/admin";
import { FormAlert } from "@/components/ui/field";
import { AuthHead } from "./auth-frame";
import { PasswordField } from "./password-field";
import { SubmitButton } from "./submit-button";

/** Last step of the reset flow, reachable only after the right code. */
export function ResetForm() {
  const t = useTranslations("admin.auth");
  const tc = useTranslations("admin.c");
  const tv = useTranslations("admin.validation");
  const { submit, busy, error } = useSubmit();

  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema(tv)),
    mode: "onTouched",
    defaultValues: { next: "", confirm: "" },
  });
  const errors = form.formState.errors;

  return (
    <div className="animate-[popUp_0.45s_cubic-bezier(0.2,1,0.3,1)_both]">
      <AuthHead
        back={{ href: "/auth/login", label: t("fpBack") }}
        title={t("rpT")}
        subtitle={t("rpSub")}
      />
      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          submit(() => resetPassword(values)),
        )}
        className="grid gap-3.5"
      >
        <PasswordField
          label={t("rpNext")}
          inputClassName="sh-4 shc-soft"
          error={errors.next?.message}
          registration={form.register("next")}
          autoComplete="new-password"
        />
        <PasswordField
          label={t("rpConfirm")}
          inputClassName="sh-4 shc-soft"
          error={errors.confirm?.message}
          registration={form.register("confirm")}
          autoComplete="new-password"
        />
        <FormAlert message={error} />
        <SubmitButton
          busy={busy}
          busyLabel={tc("saving")}
          className="btn-lg mt-1 sh-6"
        >
          {t("rpSave")}
        </SubmitButton>
      </form>
    </div>
  );
}
