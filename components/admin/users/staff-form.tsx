"use client";

import { useState } from "react";
import { useForm, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  createUser,
  deleteUser,
  resetUserTwoFactor,
  updateUser,
} from "@/lib/actions/users";
import { permissionsFrom } from "@/lib/auth/permissions";
import type { BranchName } from "@/lib/data/branches";
import type { StaffRecord } from "@/lib/data/users";
import { useSubmit } from "@/lib/hooks/use-submit";
import { userSchema, type UserValues } from "@/lib/schemas/admin";
import { useUi } from "@/lib/store/ui";
import { cn } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { CheckIcon, LockIcon, TrashIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import {
  IdentityFields,
  type IdentityValues,
} from "@/components/admin/identity-fields";
import { PasswordField } from "@/components/admin/password-field";
import { SubmitButton } from "@/components/admin/submit-button";
import { PageHead } from "@/components/admin/ui";
import { BranchPicker } from "./branch-picker";
import { PermissionGrid } from "./permission-grid";

const LIST = "/dashboard/users";
const CARD =
  "min-w-0 rounded-3xl border-4 border-ox bg-cream2 p-[clamp(18px,2vw,26px)] sh-6";
const HEADING = "display text-[26px] leading-none text-ox";

/** Twelve characters without look-alikes, easy enough to read out. */
function suggestPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(
    crypto.getRandomValues(new Uint32Array(12)),
    (n) => alphabet[n % alphabet.length],
  ).join("");
}

/** Create or edit a staff member: who they are, and what they may do. */
export function StaffForm({
  existing,
  branches,
}: {
  existing?: StaffRecord;
  /** Every branch, to choose theirs from. */
  branches: BranchName[];
}) {
  const t = useTranslations("admin.users");
  const tc = useTranslations("admin.c");
  const td = useTranslations("admin.catF");
  const tv = useTranslations("admin.validation");
  const locale = useLocale();
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const [asking, setAsking] = useState<"delete" | "twoFactor" | null>(null);

  const form = useForm<UserValues>({
    resolver: zodResolver(userSchema(tv, !existing)),
    mode: "onTouched",
    defaultValues: {
      nameEn: existing?.nameEn ?? "",
      nameAr: existing?.nameAr ?? "",
      username: existing?.username ?? "",
      email: existing?.email ?? "",
      password: "",
      active: existing?.active ?? true,
      permissions: existing?.permissions ?? permissionsFrom(() => false),
      allBranches: existing?.allBranches ?? false,
      // A shop with one branch: that one, so nobody has to think about it.
      branchIds:
        existing?.branchIds ??
        (branches.length === 1 ? [branches[0].id] : []),
    },
  });
  const errors = form.formState.errors;
  const active = form.watch("active");

  const { submit, busy, error } = useSubmit((field, message) =>
    form.setError(
      field as keyof UserValues,
      { message },
      { shouldFocus: true },
    ),
  );
  const question = useSubmit();

  const backToList = (message: string) => {
    pushToast(message);
    router.push(LIST);
  };

  const onSubmit = form.handleSubmit((values) =>
    submit(
      () => (existing ? updateUser(existing.id, values) : createUser(values)),
      () => backToList(t("saved")),
    ),
  );

  return (
    <>
      <form
        noValidate
        onSubmit={onSubmit}
        className="grid gap-[clamp(14px,1.8vw,20px)]"
      >
        <PageHead
          title={t(existing ? "editT" : "newT")}
          subtitle={t(existing ? "editSub" : "newSub")}
          actions={
            <>
              <button
                type="button"
                onClick={() => router.push(LIST)}
                className="btn btn-sm bg-cream2 text-ox sh-4 hover:bg-cream"
              >
                {tc("cancel")}
              </button>
              <SubmitButton busy={busy} busyLabel={tc("saving")}>
                <CheckIcon className="size-4" />
                {tc(existing ? "saveChanges" : "save")}
              </SubmitButton>
            </>
          }
        />
        <FormAlert message={error} />

        <div className="grid items-start gap-[clamp(14px,1.8vw,20px)] [grid-template-columns:minmax(0,1fr)_minmax(0,1.15fr)] max-[1100px]:[grid-template-columns:minmax(0,1fr)]">
          <div className="grid min-w-0 gap-[clamp(14px,1.8vw,20px)]">
            <section className={CARD}>
              <h2 className={cn(HEADING, "mb-[18px]")}>{t("who")}</h2>
              <div className="grid gap-3.5">
                <IdentityFields
                  // This form has these four boxes and more.
                  register={
                    form.register as unknown as UseFormRegister<IdentityValues>
                  }
                  errors={errors}
                  usernameHint={t("usernameHint")}
                  emailHint={t("emailHint")}
                />
                <PasswordField
                  label={t("password")}
                  hint={t(existing ? "passEditHint" : "passNewHint")}
                  error={errors.password?.message}
                  registration={form.register("password")}
                  autoComplete="new-password"
                >
                  {(reveal) => (
                    <button
                      type="button"
                      onClick={() => {
                        form.setValue("password", suggestPassword(), {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                        reveal();
                      }}
                      className="text-[11px] font-extrabold tracking-[0.14em] text-red"
                    >
                      {t("generate")}
                    </button>
                  )}
                </PasswordField>
              </div>
            </section>

            <section className={CARD}>
              <h2 className={HEADING}>{t("branches")}</h2>
              <p className="mt-2 mb-4 max-w-[520px] text-[13px] leading-normal font-semibold text-body">
                {t("branchesSub")}
              </p>
              <BranchPicker
                branches={branches}
                all={form.watch("allBranches")}
                ids={form.watch("branchIds")}
                error={errors.branchIds?.message}
                onChange={({ all, ids }) => {
                  form.setValue("allBranches", all, { shouldDirty: true });
                  form.setValue("branchIds", ids, {
                    shouldDirty: true,
                    shouldValidate: form.formState.isSubmitted,
                  });
                }}
              />
            </section>

            <section className={CARD}>
              <h2 className={HEADING}>{t("account")}</h2>
              <p className="mt-2 mb-4 max-w-[520px] text-[13px] leading-normal font-semibold text-body">
                {t("accountSub")}
              </p>
              <div
                role="radiogroup"
                aria-label={t("account")}
                className="flex max-w-[380px] gap-2 rounded-full border-[3px] border-ox bg-cream p-1"
              >
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    role="radio"
                    aria-checked={active === value}
                    onClick={() =>
                      form.setValue("active", value, { shouldDirty: true })
                    }
                    className={cn(
                      "flex-1 rounded-full px-2 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.12em] text-ox transition-colors",
                      active === value && (value ? "bg-grass" : "bg-yolk"),
                    )}
                  >
                    {t(value ? "active" : "suspended")}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <section className={CARD}>
            <h2 className={HEADING}>{t("perms")}</h2>
            <p className="mt-2 mb-4 text-[13px] leading-normal font-semibold text-body">
              {t("permsSub")}
            </p>
            <PermissionGrid
              value={form.watch("permissions")}
              onChange={(next) =>
                form.setValue("permissions", next, {
                  shouldDirty: true,
                  shouldValidate: form.formState.isSubmitted,
                })
              }
            />
          </section>
        </div>

        {existing?.twoFactor && (
          <section
            className={cn(
              CARD,
              "flex flex-wrap items-center justify-between gap-4",
            )}
          >
            <div className="min-w-0">
              <h2 className={HEADING}>{t("twoT")}</h2>
              <p className="mt-2 max-w-[560px] text-[13px] leading-normal font-semibold text-body">
                {t("twoSub")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAsking("twoFactor")}
              className="btn btn-sm bg-yolk text-ox sh-4 hover:bg-ox hover:text-yolk"
            >
              <LockIcon className="size-4" />
              {t("twoOff")}
            </button>
          </section>
        )}

        {existing && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-4 border-ox bg-red p-[clamp(18px,2vw,24px)] sh-6">
            <div className="min-w-0">
              <h2 className="display text-[24px] leading-none text-yolk">
                {td("danger")}
              </h2>
              <p className="mt-2 max-w-[560px] text-[13px] leading-normal font-semibold text-white">
                {t("dangerSub")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAsking("delete")}
              className="btn rounded-full border-[3px] border-cream bg-ox px-[22px] pt-[13px] pb-2.5 text-[12px] tracking-[0.14em] text-cream hover:bg-white hover:text-red"
            >
              <TrashIcon className="size-4" />
              {t("delBtn")}
            </button>
          </section>
        )}
      </form>

      {existing && asking && (
        <ConfirmDialog
          title={t(asking === "delete" ? "delQ" : "twoQ", {
            name: locale === "ar" ? existing.nameAr : existing.nameEn,
          })}
          body={t(asking === "delete" ? "dangerSub" : "twoSub")}
          action={t(asking === "delete" ? "delBtn" : "twoOff")}
          busy={question.busy}
          error={question.error}
          onClose={() => setAsking(null)}
          onConfirm={() =>
            asking === "delete"
              ? question.submit(
                  () => deleteUser(existing.id),
                  () => backToList(t("deleted")),
                )
              : question.submit(
                  () => resetUserTwoFactor(existing.id),
                  () => {
                    setAsking(null);
                    pushToast(t("twoDone"));
                  },
                )
          }
        />
      )}
    </>
  );
}
