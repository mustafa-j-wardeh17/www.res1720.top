"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from "@/lib/actions/categories";
import type { CategoryRecord } from "@/lib/data/catalogue";
import { useSubmit } from "@/lib/hooks/use-submit";
import {
  categorySchema,
  type CategoryParsed,
  type CategoryValues,
} from "@/lib/schemas/catalogue";
import { useUi } from "@/lib/store/ui";
import { cn, formatDate, localizeDigits, slugify } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import { useCan } from "@/components/admin/current-user";
import { CategoryPhoto } from "./category-photo";
import {
  CARD,
  COLUMN,
  CopyInput,
  DangerZone,
  FormHead,
  HEADING,
  Pair,
  SlugInput,
  StatusSwitch,
} from "./form-parts";
import { typedNumber } from "./typed-number";

const LIST = "/dashboard/product-categories";

/** Create a category, or edit `existing`. */
export function CategoryForm({
  existing,
  nextOrder = 1,
}: {
  existing?: CategoryRecord;
  /** Where a new one goes unless told otherwise. */
  nextOrder?: number;
}) {
  const t = useTranslations("admin.catF");
  const tc = useTranslations("admin.cats");
  const tv = useTranslations("admin.validation");
  const locale = useLocale();
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const canDelete = useCan()("categories", "delete");

  // Third generic = the *parsed* shape: `order` is typed as text and becomes a
  // number in the schema. The server parses the typed values again.
  const form = useForm<CategoryValues, unknown, CategoryParsed>({
    resolver: zodResolver(categorySchema(tv)),
    mode: "onTouched",
    defaultValues: existing
      ? {
          ...existing.values,
          order: localizeDigits(existing.values.order, locale),
        }
      : {
          nameEn: "",
          nameAr: "",
          slug: "",
          descEn: "",
          descAr: "",
          status: "live",
          order: localizeDigits(String(nextOrder), locale),
          image: null,
        },
  });
  const { errors } = form.formState;
  const { submit, busy, error } = useSubmit((field, message) =>
    form.setError(
      field as keyof CategoryValues,
      { message },
      { shouldFocus: true },
    ),
  );

  const order = typedNumber(form.watch("order")) ?? 0;
  const setOrder = (next: number) =>
    form.setValue("order", localizeDigits(String(Math.max(1, next)), locale), {
      shouldDirty: true,
      shouldValidate: true,
    });

  const generateSlug = () =>
    form.setValue("slug", slugify(form.getValues("nameEn")), {
      shouldDirty: true,
      shouldValidate: true,
    });

  const backToList = (message: string) => {
    pushToast(message);
    router.push(LIST);
  };

  const onSubmit = form.handleSubmit(() => {
    const values = form.getValues();
    submit(
      () =>
        existing ? updateCategory(existing.id, values) : createCategory(values),
      () => backToList(t("saved")),
    );
  });

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <form
        noValidate
        onSubmit={onSubmit}
        className="grid gap-[clamp(14px,1.8vw,20px)]"
      >
        <FormHead
          title={t(existing ? "editT" : "newT")}
          subtitle={t(existing ? "editSub" : "newSub")}
          isNew={!existing}
          busy={busy}
          onCancel={() => router.push(LIST)}
        />
        <FormAlert message={error} />

        <div className="grid items-start gap-[clamp(14px,1.8vw,20px)] [grid-template-columns:minmax(0,2.1fr)_minmax(260px,1fr)] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
          <section className={cn(CARD, "grid grid-cols-1 gap-3.5")}>
            <div className="mb-1">
              <h2 className={HEADING}>{t("basic")}</h2>
              <p className="mt-2 text-[13px] font-semibold text-body">
                {t("basicSub")}
              </p>
            </div>
            <Pair>
              <CopyInput
                lang="en"
                label={t("nameEn")}
                placeholder={t("nameEnPh")}
                error={errors.nameEn?.message}
                registration={form.register("nameEn", {
                  onBlur: () => {
                    if (!form.getValues("slug")) generateSlug();
                  },
                })}
              />
              <CopyInput
                lang="ar"
                label={t("nameAr")}
                placeholder={t("nameArPh")}
                error={errors.nameAr?.message}
                registration={form.register("nameAr")}
              />
            </Pair>
            <SlugInput
              placeholder={t("slugPh")}
              error={errors.slug?.message}
              registration={form.register("slug")}
              onGenerate={generateSlug}
            />
            <Pair>
              <CopyInput
                long
                lang="en"
                label={t("descEn")}
                placeholder={t("descPh")}
                error={errors.descEn?.message}
                registration={form.register("descEn")}
              />
              <CopyInput
                long
                lang="ar"
                label={t("descAr")}
                placeholder={t("descPhAr")}
                error={errors.descAr?.message}
                registration={form.register("descAr")}
              />
            </Pair>
          </section>

          <div className={COLUMN}>
            <section className={CARD}>
              <h2 className={HEADING}>{t("media")}</h2>
              <p className="mt-2 mb-3.5 text-[12.5px] leading-[1.45] font-semibold text-body">
                {t("mediaSub")}
              </p>
              <CategoryPhoto
                value={form.watch("image")}
                onChange={(photo) =>
                  form.setValue("image", photo, { shouldDirty: true })
                }
              />
            </section>

            <section className={cn(CARD, "grid grid-cols-1 gap-4")}>
              <h2 className={HEADING}>{t("publish")}</h2>
              <StatusSwitch
                label={t("publish")}
                value={form.watch("status")}
                onChange={(status) =>
                  form.setValue("status", status, { shouldDirty: true })
                }
              />

              <Field
                label={t("order")}
                hint={t("orderHint")}
                error={errors.order?.message}
              >
                {(props) => (
                  <span
                    className={cn(
                      "flex items-center gap-2 rounded-[14px] border-[3.5px] bg-white px-2 py-1.5",
                      errors.order ? "border-red" : "border-ox",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setOrder(order - 1)}
                      aria-label={t("orderLess")}
                      className="size-8 rounded-[9px] border-[2.5px] border-ox bg-cream text-[17px] leading-none font-extrabold text-ox"
                    >
                      −
                    </button>
                    <input
                      id={props.id}
                      aria-invalid={props["aria-invalid"]}
                      aria-describedby={props["aria-describedby"]}
                      {...form.register("order")}
                      dir="ltr"
                      inputMode="numeric"
                      className="min-w-0 flex-1 border-0 bg-transparent text-center text-[16px] font-extrabold outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setOrder(order + 1)}
                      aria-label={t("orderMore")}
                      className="size-8 rounded-[9px] border-[2.5px] border-ox bg-yolk text-[17px] leading-none font-extrabold text-ox"
                    >
                      +
                    </button>
                  </span>
                )}
              </Field>

              {existing && (
                <dl className="grid gap-2 border-t-[3px] border-dashed border-ox/25 pt-3.5 text-[12px] font-bold text-mut">
                  <div className="flex justify-between gap-2.5">
                    <dt>{t("created")}</dt>
                    <dd className="text-ox">
                      {formatDate(existing.createdAt, locale)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2.5">
                    <dt>{t("updated")}</dt>
                    <dd className="text-ox">
                      {formatDate(existing.updatedAt, locale)}
                    </dd>
                  </div>
                </dl>
              )}
            </section>
          </div>
        </div>
      </form>

      {existing && canDelete && (
        <DangerZone
          body={t("dangerSub")}
          button={t("delBtn")}
          question={tc("delQ", {
            name: existing.values[locale === "ar" ? "nameAr" : "nameEn"],
          })}
          onDelete={() => deleteCategory(existing.id)}
          onDeleted={() => backToList(tc("del"))}
        />
      )}
    </div>
  );
}
