"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  finishTwoFactor,
  renewRecoveryCodes,
  startTwoFactor,
  stopTwoFactor,
  type TwoFactorSetup,
} from "@/lib/actions/account";
import type { Result } from "@/lib/actions/result";
import type { OwnAccount } from "@/lib/data/users";
import { useSubmit } from "@/lib/hooks/use-submit";
import {
  confirmSchema,
  otpSchema,
  type ConfirmValues,
  type OtpValues,
} from "@/lib/schemas/admin";
import { useUi } from "@/lib/store/ui";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { CheckIcon } from "@/components/ui/icons";
import { CodeCells, EMPTY_CODE } from "@/components/admin/code-cells";
import { PasswordField } from "@/components/admin/password-field";
import { SubmitButton } from "@/components/admin/submit-button";
import { StatusPill } from "@/components/admin/ui";
import { Panel } from "./panel";

/**
 * Two-factor sign-in. Off → password → scan and confirm → recovery codes → on.
 *
 * The recovery codes exist in readable form only in this component's memory,
 * between the server making them and the person saying they are saved.
 */
export function TwoFactorTab({ status }: { status: OwnAccount["twoFactor"] }) {
  const t = useTranslations("admin.settings.two");
  const locale = useLocale();
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [, startTransition] = useTransition();

  if (codes) {
    return (
      <RecoveryCodes
        codes={codes}
        onDone={() =>
          startTransition(() => {
            setCodes(null);
            setSetup(null);
            router.refresh();
          })
        }
      />
    );
  }

  const pill = (
    <StatusPill live={Boolean(status)} label={t(status ? "on" : "off")} />
  );

  if (status) {
    return (
      <>
        <Panel
          title={t("t")}
          subtitle={`${t("since", { date: formatDate(status.since, locale) })} ${t("why")}`}
          aside={pill}
        />
        <Panel
          title={t("manageT")}
          subtitle={t("renewSub")}
          aside={
            <span
              className={cn(
                "rounded-full border-2 border-ox px-3 pt-1.5 pb-1 text-[12px] font-extrabold text-ox",
                status.recoveryCodesLeft <= 2 ? "bg-yolk" : "bg-white",
              )}
            >
              {t("left", { n: formatNumber(status.recoveryCodesLeft, locale) })}
            </span>
          }
        >
          <ConfirmForm
            label={t("renew")}
            className="bg-yolk text-ox hover:bg-ox hover:text-yolk"
            action={renewRecoveryCodes}
            onDone={({ recoveryCodes }) => setCodes(recoveryCodes)}
          />
        </Panel>
        <Panel title={t("stopT")} subtitle={t("stopSub")}>
          <ConfirmForm
            label={t("stop")}
            action={stopTwoFactor}
            onDone={() => pushToast(t("stopped"))}
          />
        </Panel>
      </>
    );
  }

  return (
    <Panel title={t("t")} subtitle={t("why")} aside={pill}>
      {setup ? (
        <SetupSteps setup={setup} onDone={setCodes} />
      ) : (
        <ConfirmForm
          label={t("start")}
          hint={t("startHint")}
          action={startTwoFactor}
          onDone={setSetup}
        />
      )}
    </Panel>
  );
}

/** Password again, then do it. */
function ConfirmForm<T extends object>({
  label,
  hint,
  className,
  action,
  onDone,
}: {
  label: string;
  hint?: string;
  className?: string;
  action: (values: ConfirmValues) => Promise<Result<T>>;
  onDone: (result: T) => void;
}) {
  const t = useTranslations("admin.settings.account");
  const tv = useTranslations("admin.validation");
  const form = useForm<ConfirmValues>({
    resolver: zodResolver(confirmSchema(tv)),
    defaultValues: { current: "" },
  });
  const { submit, busy, error } = useSubmit((_, message) =>
    form.setError("current", { message }, { shouldFocus: true }),
  );

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) =>
        submit(
          () => action(values),
          (result) => {
            form.reset();
            onDone(result as T);
          },
        ),
      )}
      className="grid max-w-[420px] grid-cols-1 gap-3.5"
    >
      <PasswordField
        label={t("current")}
        hint={hint}
        error={form.formState.errors.current?.message}
        registration={form.register("current")}
        autoComplete="current-password"
      />
      <FormAlert message={error} />
      <div>
        <SubmitButton busy={busy} busyLabel={label} className={className}>
          {label}
        </SubmitButton>
      </div>
    </form>
  );
}

function SetupSteps({
  setup: { secret, qr },
  onDone,
}: {
  setup: TwoFactorSetup;
  onDone: (recoveryCodes: string[]) => void;
}) {
  const t = useTranslations("admin.settings.two");
  const tv = useTranslations("admin.validation");
  const { submit, busy, error } = useSubmit();
  const form = useForm<OtpValues>({
    resolver: zodResolver(otpSchema(tv)),
    defaultValues: { digits: EMPTY_CODE },
  });
  const problem = form.formState.errors.digits?.message ?? error;

  return (
    <ol className="grid grid-cols-1 gap-7">
      <Step n={1} title={t("scanT")} text={t("scanSub")}>
        <div className="flex flex-wrap items-center gap-5">
          <svg
            role="img"
            aria-label={t("qrAlt")}
            viewBox={`0 0 ${qr.size} ${qr.size}`}
            shapeRendering="crispEdges"
            className="size-[200px] flex-none rounded-[20px] border-4 border-ox bg-white text-ox"
          >
            <path d={qr.path} fill="currentColor" />
          </svg>
          <div className="min-w-0 flex-[1_1_200px]">
            <p className="text-[13px] leading-normal font-semibold text-body">
              {t("manual")}
            </p>
            <code
              dir="ltr"
              className="mt-2 block rounded-2xl border-[3px] border-dashed border-ox bg-white px-4 py-3 text-center font-mono text-[15px] leading-relaxed font-bold tracking-[0.06em] text-ox select-all"
            >
              {secret.match(/.{4}/g)?.join(" ")}
            </code>
          </div>
        </div>
      </Step>

      <Step n={2} title={t("codeT")} text={t("codeSub")}>
        <form
          noValidate
          onSubmit={form.handleSubmit(({ digits }) =>
            submit(
              () => finishTwoFactor(digits.join("")),
              ({ recoveryCodes }) => onDone(recoveryCodes),
            ),
          )}
          className="grid max-w-[420px] grid-cols-1 gap-3.5"
        >
          <CodeCells
            value={form.watch("digits")}
            invalid={Boolean(problem)}
            onChange={(next) => {
              form.setValue("digits", next);
              form.clearErrors("digits");
            }}
          />
          <FormAlert message={problem} />
          <div>
            <SubmitButton busy={busy} busyLabel={t("finish")}>
              {t("finish")}
            </SubmitButton>
          </div>
        </form>
      </Step>
    </ol>
  );
}

function Step({
  n,
  title,
  text,
  children,
}: {
  n: number;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  const locale = useLocale();
  return (
    <li className="grid grid-cols-1 gap-4">
      <div className="flex gap-3.5">
        <span
          aria-hidden
          className="display grid size-10 flex-none place-items-center rounded-full border-[3px] border-ox bg-red pt-1 text-[19px] leading-none text-white"
        >
          {formatNumber(n, locale)}
        </span>
        <div className="min-w-0 pt-2">
          <h3 className="display text-[22px] leading-none text-ox">{title}</h3>
          <p className="mt-2 max-w-[540px] text-[13.5px] leading-relaxed font-semibold text-body">
            {text}
          </p>
        </div>
      </div>
      {children}
    </li>
  );
}

function RecoveryCodes({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const t = useTranslations("admin.settings.two");
  const pushToast = useUi((s) => s.pushToast);
  const text = codes.join("\n");

  const download = () => {
    const url = URL.createObjectURL(new Blob([`SMASHFIRE\n\n${text}\n`]));
    const link = document.createElement("a");
    link.href = url;
    link.download = "smashfire-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Panel title={t("codesT")} subtitle={t("codesSub")} className="bg-yolk">
      <ul
        dir="ltr"
        className="grid max-w-[460px] grid-cols-2 gap-x-6 gap-y-2.5 rounded-[20px] border-4 border-ox bg-white px-5 py-4 text-center font-mono text-[16px] font-bold tracking-[0.04em] text-ox max-[420px]:grid-cols-1"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            pushToast(t("copied"));
          }}
          className="btn btn-sm bg-cream2 text-ox sh-4 hover:bg-white"
        >
          {t("copy")}
        </button>
        <button
          type="button"
          onClick={download}
          className="btn btn-sm bg-cream2 text-ox sh-4 hover:bg-white"
        >
          {t("download")}
        </button>
        <button
          type="button"
          onClick={onDone}
          className="btn btn-sm bg-red text-white sh-4 hover:bg-ox"
        >
          <CheckIcon className="size-4" />
          {t("done")}
        </button>
      </div>
    </Panel>
  );
}
