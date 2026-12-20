"use client";

import { useTranslations } from "next-intl";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { cn } from "@/lib/utils";
import { Field } from "@/components/ui/field";
import { LangTag } from "./ui";

export interface IdentityValues {
  nameEn: string;
  nameAr: string;
  username: string;
  email: string;
}

const PAIR =
  "grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))]";

/**
 * Name in both languages, username, email: the same four boxes for the owner
 * editing a staff member and for anyone editing themselves.
 */
export function IdentityFields({
  register,
  errors,
  usernameHint,
  emailHint,
}: {
  register: UseFormRegister<IdentityValues>;
  errors: FieldErrors<IdentityValues>;
  usernameHint?: string;
  emailHint: string;
}) {
  const t = useTranslations("admin");

  const name = (key: "nameEn" | "nameAr", lang: "en" | "ar") => (
    <Field
      className="content-start"
      label={
        <span className="flex items-center gap-2">
          <LangTag lang={lang} />
          {t(`catF.${key}`)}
        </span>
      }
      error={errors[key]?.message}
    >
      {(props) => (
        <input
          {...props}
          {...register(key)}
          dir={lang === "ar" ? "rtl" : "ltr"}
          lang={lang}
          autoComplete="off"
          className={cn(props.className, "field-admin")}
        />
      )}
    </Field>
  );

  return (
    <>
      <div className={PAIR}>
        {name("nameEn", "en")}
        {name("nameAr", "ar")}
      </div>
      <div className={PAIR}>
        <Field
          className="content-start"
          label={t("users.username")}
          hint={usernameHint}
          error={errors.username?.message}
        >
          {(props) => (
            <input
              {...props}
              {...register("username")}
              dir="ltr"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className={cn(props.className, "field-admin text-start")}
            />
          )}
        </Field>
        <Field
          className="content-start"
          label={t("users.email")}
          hint={emailHint}
          error={errors.email?.message}
        >
          {(props) => (
            <input
              {...props}
              {...register("email")}
              type="email"
              dir="ltr"
              autoComplete="off"
              className={cn(props.className, "field-admin text-start")}
            />
          )}
        </Field>
      </div>
    </>
  );
}
