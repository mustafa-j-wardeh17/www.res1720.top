"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { resendReset, verifyReset, verifySignIn } from "@/lib/actions/auth";
import { useSubmit } from "@/lib/hooks/use-submit";
import { otpSchema, type OtpValues } from "@/lib/schemas/admin";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import { AuthHead } from "./auth-frame";
import { CodeCells, EMPTY_CODE } from "./code-cells";
import { SubmitButton } from "./submit-button";

const RESEND_SECONDS = 45;

/** A six-digit code and what to do with it. Shared by the two screens below. */
function CodeForm({
  action,
  children,
}: {
  action: (code: string) => ReturnType<typeof verifyReset>;
  children?: React.ReactNode;
}) {
  const t = useTranslations("admin.auth");
  const tv = useTranslations("admin.validation");
  const { submit, busy, error } = useSubmit();

  const form = useForm<OtpValues>({
    resolver: zodResolver(otpSchema(tv)),
    defaultValues: { digits: EMPTY_CODE },
  });
  const digits = form.watch("digits");
  const problem = form.formState.errors.digits?.message ?? error;

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(({ digits }) =>
        submit(() => action(digits.join(""))),
      )}
    >
      <CodeCells
        value={digits}
        invalid={Boolean(problem)}
        onChange={(next) => {
          form.setValue("digits", next);
          form.clearErrors("digits");
        }}
      />
      <div className="mt-3.5">
        <FormAlert message={problem} />
      </div>
      <SubmitButton
        busy={busy}
        busyLabel={t("verifying")}
        className="btn-lg mt-5 w-full sh-6"
      >
        {t("verify")}
      </SubmitButton>
      {children}
    </form>
  );
}

const TEXT_BUTTON =
  "text-[13px] font-extrabold tracking-[0.08em] text-red underline decoration-2 underline-offset-[3px]";

/** The code emailed for a forgotten password. */
export function ResetCodeForm({ target }: { target: string }) {
  const t = useTranslations("admin.auth");
  const locale = useLocale();
  const pushToast = useUi((s) => s.pushToast);
  const { submit, busy, error } = useSubmit();
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  return (
    <div className="animate-[popUp_0.45s_cubic-bezier(0.2,1,0.3,1)_both]">
      <AuthHead
        back={{ href: "/auth/forgot-password-username", label: t("otpBack") }}
        title={t("otpT")}
        subtitle={t("otpSub")}
      />
      <div className="mb-[22px] inline-flex max-w-full items-center gap-2.5 rounded-full border-[3px] border-ox bg-yolk px-4 pt-[9px] pb-1.5 text-[13px] font-extrabold tracking-[0.08em] text-ox">
        <span
          aria-hidden
          className="size-2 flex-none animate-[blink_1.4s_ease-in-out_infinite] rounded-full bg-red"
        />
        <span dir="ltr" className="truncate">
          {target}
        </span>
      </div>

      <CodeForm action={verifyReset}>
        <div className="mt-4 grid justify-items-center gap-3 text-center text-[13px] font-semibold text-body">
          {secondsLeft <= 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                submit(resendReset, () => {
                  pushToast(t("codeSent"));
                  setSecondsLeft(RESEND_SECONDS);
                })
              }
              className={TEXT_BUTTON}
            >
              {t("resend")}
            </button>
          ) : (
            <span>
              {t("resendIn")} {formatNumber(secondsLeft, locale)} {t("sec")}
            </span>
          )}
          <FormAlert message={error} />
        </div>
      </CodeForm>
    </div>
  );
}

/** Second step of signing in, for accounts with two-factor on. */
export function SignInCodeForm({ next }: { next?: string }) {
  const t = useTranslations("admin.auth");
  const [useRecovery, setUseRecovery] = useState(false);

  return (
    <div className="animate-[popUp_0.45s_cubic-bezier(0.2,1,0.3,1)_both]">
      <AuthHead
        back={{ href: "/auth/login", label: t("twoBack") }}
        title={t("twoT")}
        subtitle={t(useRecovery ? "recoverySub" : "twoSub")}
      />
      {useRecovery ? (
        <RecoveryForm next={next} />
      ) : (
        <CodeForm action={(code) => verifySignIn(code, next)} />
      )}
      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={() => setUseRecovery((v) => !v)}
          className={TEXT_BUTTON}
        >
          {t(useRecovery ? "useApp" : "useRecovery")}
        </button>
      </div>
    </div>
  );
}

function RecoveryForm({ next }: { next?: string }) {
  const t = useTranslations("admin.auth");
  const tv = useTranslations("admin.validation");
  const { submit, busy, error } = useSubmit();
  const form = useForm({ defaultValues: { code: "" } });

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(({ code }) =>
        submit(() => verifySignIn(code, next)),
      )}
      className="grid gap-3.5"
    >
      <Field
        label={t("recoveryField")}
        error={form.formState.errors.code?.message}
      >
        {(props) => (
          <input
            {...props}
            {...form.register("code", { required: tv("recoveryRequired") })}
            dir="ltr"
            placeholder="xxxxx-xxxxx"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className={cn(
              props.className,
              "text-center font-mono text-[19px] tracking-[0.12em] sh-4 shc-soft",
            )}
          />
        )}
      </Field>
      <FormAlert message={error} />
      <SubmitButton
        busy={busy}
        busyLabel={t("verifying")}
        className="btn-lg mt-1 w-full sh-6"
      >
        {t("verify")}
      </SubmitButton>
    </form>
  );
}
