"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { changePassword } from "@/lib/actions/account";
import { useSubmit } from "@/lib/hooks/use-submit";
import { passwordSchema, type PasswordValues } from "@/lib/schemas/admin";
import { useUi } from "@/lib/store/ui";
import { FormAlert } from "@/components/ui/field";
import { PasswordField } from "@/components/admin/password-field";
import { SubmitButton } from "@/components/admin/submit-button";
import { Panel } from "./panel";

export function PasswordTab({ username }: { username: string }) {
  const t = useTranslations("admin.settings");
  const tc = useTranslations("admin.c");
  const tv = useTranslations("admin.validation");
  const pushToast = useUi((s) => s.pushToast);

  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema(tv)),
    mode: "onTouched",
    defaultValues: { current: "", next: "", confirm: "" },
  });
  const errors = form.formState.errors;
  const { submit, busy, error } = useSubmit((field, message) =>
    form.setError(
      field as keyof PasswordValues,
      { message },
      { shouldFocus: true },
    ),
  );

  return (
    <Panel title={t("password.t")} subtitle={t("password.sub")}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          submit(
            () => changePassword(values),
            () => {
              form.reset();
              pushToast(t("password.saved"));
            },
          ),
        )}
        className="grid max-w-[420px] grid-cols-1 gap-3.5"
      >
        {/* Tells password managers whose password is changing. */}
        <input
          type="text"
          autoComplete="username"
          value={username}
          readOnly
          hidden
        />
        <PasswordField
          label={t("account.current")}
          error={errors.current?.message}
          registration={form.register("current")}
          autoComplete="current-password"
        />
        <PasswordField
          label={t("password.next")}
          hint={t("password.nextHint")}
          error={errors.next?.message}
          registration={form.register("next")}
          autoComplete="new-password"
        />
        <PasswordField
          label={t("password.confirm")}
          error={errors.confirm?.message}
          registration={form.register("confirm")}
          autoComplete="new-password"
        />
        <FormAlert message={error} />
        <div className="mt-1.5">
          <SubmitButton busy={busy} busyLabel={tc("saving")}>
            {t("password.save")}
          </SubmitButton>
        </div>
      </form>
    </Panel>
  );
}
