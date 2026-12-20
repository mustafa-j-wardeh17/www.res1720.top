"use client";

import { useForm, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { updateAccount } from "@/lib/actions/account";
import type { OwnAccount } from "@/lib/data/users";
import { useSubmit } from "@/lib/hooks/use-submit";
import { accountSchema, type AccountValues } from "@/lib/schemas/admin";
import { useUi } from "@/lib/store/ui";
import { FormAlert } from "@/components/ui/field";
import { CheckIcon } from "@/components/ui/icons";
import {
  IdentityFields,
  type IdentityValues,
} from "@/components/admin/identity-fields";
import { PasswordField } from "@/components/admin/password-field";
import { SubmitButton } from "@/components/admin/submit-button";
import { Panel } from "./panel";

export function AccountTab({ account }: { account: OwnAccount }) {
  const t = useTranslations("admin.settings.account");
  const tc = useTranslations("admin.c");
  const tv = useTranslations("admin.validation");
  const pushToast = useUi((s) => s.pushToast);

  const { nameEn, nameAr, username, email } = account;
  const form = useForm<AccountValues>({
    resolver: zodResolver(accountSchema(tv)),
    mode: "onTouched",
    // `values`, not `defaultValues`: after a save the new ones take over.
    values: { nameEn, nameAr, username, email, current: "" },
  });
  const { submit, busy, error } = useSubmit((field, message) =>
    form.setError(
      field as keyof AccountValues,
      { message },
      { shouldFocus: true },
    ),
  );

  // Those two are ways into the account, so the server wants the password.
  const typed = form.watch(["username", "email"]);
  const needsPassword =
    typed[0].trim().toLowerCase() !== username ||
    typed[1].trim().toLowerCase() !== email;

  const onSubmit = form.handleSubmit((values) => {
    if (needsPassword && !values.current) {
      form.setError(
        "current",
        { message: tv("passRequired") },
        { shouldFocus: true },
      );
      return;
    }
    submit(
      () => updateAccount(values),
      () => {
        form.resetField("current");
        pushToast(t("saved"));
      },
    );
  });

  return (
    <Panel title={t("t")} subtitle={t("sub")}>
      <form noValidate onSubmit={onSubmit} className="grid gap-3.5">
        <IdentityFields
          // This form has these four boxes and one more.
          register={form.register as unknown as UseFormRegister<IdentityValues>}
          errors={form.formState.errors}
          emailHint={t("emailHint")}
        />
        {needsPassword && (
          <div className="max-w-[420px] animate-[pop_0.25s_ease_both]">
            <PasswordField
              label={t("current")}
              hint={t("currentHint")}
              error={form.formState.errors.current?.message}
              registration={form.register("current")}
              autoComplete="current-password"
            />
          </div>
        )}
        <FormAlert message={error} />
        <div className="mt-1.5">
          <SubmitButton busy={busy} busyLabel={tc("saving")}>
            <CheckIcon className="size-4" />
            {tc("saveChanges")}
          </SubmitButton>
        </div>
      </form>
    </Panel>
  );
}
