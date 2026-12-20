"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { signIn } from "@/lib/actions/auth";
import { useSubmit } from "@/lib/hooks/use-submit";
import { loginSchema, type LoginValues } from "@/lib/schemas/admin";
import { cn } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import { CheckIcon } from "@/components/ui/icons";
import { PasswordField } from "./password-field";
import { SubmitButton } from "./submit-button";

/**
 * Sign-in. The action moves on by itself: to the console, or to the code screen
 * for accounts with two-factor on.
 */
export function LoginForm({
  next,
  justReset,
}: {
  /** Where they were going when they were sent here. */
  next?: string;
  justReset: boolean;
}) {
  const t = useTranslations("admin.auth");
  const tv = useTranslations("admin.validation");
  const { submit, busy, error } = useSubmit();

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema(tv)),
    mode: "onTouched",
    defaultValues: { user: "", pass: "", remember: true },
  });
  const remember = form.watch("remember");
  const errors = form.formState.errors;

  return (
    <div className="animate-[popUp_0.45s_cubic-bezier(0.2,1,0.3,1)_both]">
      <div className="kicker border-[3px] border-ox bg-red px-[15px] pt-[7px] pb-1 text-[11px] text-white sh-3">
        {t("tag")}
      </div>
      <h2 className="display mt-4 mb-2 text-[clamp(38px,4.4vw,58px)] leading-[0.92] text-ox">
        {t("loginT")}
      </h2>
      <p className="mb-6 text-[15px] leading-[1.55] font-semibold text-body">
        {t("loginSub")}
      </p>

      <form
        noValidate
        onSubmit={form.handleSubmit((values) =>
          submit(() => signIn(values, next)),
        )}
        className="grid gap-3.5"
      >
        {justReset && !error && (
          <p
            role="status"
            className="flex items-center gap-2.5 rounded-2xl border-[3px] border-ox bg-mint px-4 pt-[13px] pb-2.5 text-[13.5px] font-bold text-ox"
          >
            <CheckIcon className="size-4 flex-none" />
            {t("resetDone")}
          </p>
        )}

        <Field label={t("user")} error={errors.user?.message}>
          {(props) => (
            <input
              {...props}
              {...form.register("user")}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              className={cn(props.className, "sh-4 shc-soft")}
            />
          )}
        </Field>

        <PasswordField
          label={t("pass")}
          labelClassName="text-[11.5px] tracking-[0.2em]"
          inputClassName="sh-4 shc-soft"
          error={errors.pass?.message}
          registration={form.register("pass")}
          autoComplete="current-password"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={remember}
            onClick={() => form.setValue("remember", !remember)}
            className="flex items-center gap-2.5 text-[13.5px] font-bold text-ox"
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-lg border-[3px] border-ox transition-colors",
                remember ? "bg-red text-white" : "bg-white text-transparent",
              )}
            >
              <CheckIcon className="size-3.5" />
            </span>
            {t("remember")}
          </button>

          <Link
            href="/auth/forgot-password-username"
            className="text-[12.5px] font-extrabold tracking-[0.06em] text-red underline decoration-2 underline-offset-[3px]"
          >
            {t("forgotQ")}
          </Link>
        </div>

        <FormAlert message={error} />

        <SubmitButton
          busy={busy}
          busyLabel={t("signingIn")}
          className="btn-lg mt-1 sh-6"
        >
          {t("signIn")}
        </SubmitButton>
      </form>
    </div>
  );
}
