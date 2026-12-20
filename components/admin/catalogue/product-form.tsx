"use client";

import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  createProduct,
  deleteProduct,
  updateProduct,
} from "@/lib/actions/products";
import type {
  BadgeChoice,
  CategoryChoice,
  ProductRecord,
} from "@/lib/data/catalogue";
import { useSubmit } from "@/lib/hooks/use-submit";
import {
  productSchema,
  type ProductParsed,
  type ProductValues,
} from "@/lib/schemas/catalogue";
import { useUi } from "@/lib/store/ui";
import { cn, localizeDigits, money, slugify } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { useCan } from "@/components/admin/current-user";
import { ProductBadge } from "@/components/site/product-badge";
import { ProductPhotos } from "@/components/site/product-photos";
import { BadgeManager, type ManagerStart } from "./badge-manager";
import { BadgePicker } from "./badge-picker";
import {
  CARD,
  COLUMN,
  CopyInput,
  DangerZone,
  FormHead,
  HEADING,
  MoneyInput,
  Pair,
  SelectInput,
  SlugInput,
  StatusSwitch,
} from "./form-parts";
import { OptionsEditor } from "./options-editor";
import { ProductPhotosField } from "./product-photos-field";
import { typedNumber } from "./typed-number";

const LIST = "/dashboard/products";

/** The saved amounts in the digits of the page. The schema reads either. */
const inDigitsOf = (locale: string, values: ProductValues): ProductValues => ({
  ...values,
  price: localizeDigits(values.price, locale),
  optionGroups: values.optionGroups.map((group) => ({
    ...group,
    options: group.options.map((option) => ({
      ...option,
      priceDelta: localizeDigits(option.priceDelta, locale),
    })),
  })),
});

/**
 * Create a product, or edit `existing`.
 *
 * The side column shows the card customers will see, with the photos as they
 * stand and its own language switch, so the Arabic card can be checked without
 * leaving the form or changing the console's language.
 */
export function ProductForm({
  existing,
  categories,
  badges: initialBadges,
}: {
  existing?: ProductRecord;
  categories: CategoryChoice[];
  badges: BadgeChoice[];
}) {
  const t = useTranslations("admin.prodF");
  const tp = useTranslations("admin.prods");
  const to = useTranslations("admin.options");
  const tv = useTranslations("admin.validation");
  const ts = useTranslations("admin.c");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const canDelete = useCan()("products", "delete");
  // The badge manager changes these while the form is open.
  const [badges, setBadges] = useState(initialBadges);
  const [manager, setManager] = useState<ManagerStart | null>(null);

  // Third generic = the *parsed* shape: prices are typed as text and become
  // numbers in the schema. The server parses the typed values again.
  const form = useForm<ProductValues, unknown, ProductParsed>({
    resolver: zodResolver(productSchema(tv)),
    mode: "onTouched",
    defaultValues: existing
      ? inDigitsOf(locale, existing.values)
      : {
          nameEn: "",
          nameAr: "",
          slug: "",
          descEn: "",
          descAr: "",
          category: "",
          price: "",
          badge: "",
          status: "live",
          images: [],
          optionGroups: [],
        },
  });
  const { errors } = form.formState;
  const { submit, busy, error } = useSubmit((field, message) => {
    if (field === "badge") {
      // Deleted by someone else since this page opened: it is no choice now.
      const gone = form.getValues("badge");
      setBadges((list) => list.filter((one) => String(one.id) !== gone));
      form.setValue("badge", "");
    }
    form.setError(
      field as keyof ProductValues,
      { message },
      { shouldFocus: true },
    );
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

  const onSubmit = form.handleSubmit(
    () => {
      const values = form.getValues();
      submit(
        () =>
          existing ? updateProduct(existing.id, values) : createProduct(values),
        () => backToList(t("saved")),
      );
    },
    (problems) => {
      // A text box with a problem is focused, which brings it into view. The
      // photos have nothing to focus.
      const [first] = Object.keys(problems);
      if (first === "images") {
        document
          .getElementById("photos")
          ?.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    },
  );

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <FormProvider {...form}>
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

          <div className="grid items-start gap-[clamp(14px,1.8vw,20px)] [grid-template-columns:minmax(0,2.1fr)_minmax(270px,1fr)] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
            <div className={COLUMN}>
              <section className={cn(CARD, "grid grid-cols-1 gap-3.5")}>
                <h2 className={cn(HEADING, "mb-1")}>{t("basic")}</h2>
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
                  placeholder="bacon-backfire"
                  error={errors.slug?.message}
                  registration={form.register("slug")}
                  onGenerate={generateSlug}
                />
                <Pair>
                  <CopyInput
                    long
                    lang="en"
                    label={t("shortEn")}
                    placeholder={t("shortPh")}
                    error={errors.descEn?.message}
                    registration={form.register("descEn")}
                  />
                  <CopyInput
                    long
                    lang="ar"
                    label={t("shortAr")}
                    placeholder={t("shortPhAr")}
                    error={errors.descAr?.message}
                    registration={form.register("descAr")}
                  />
                </Pair>
              </section>

              <section className={CARD}>
                <h2 className={HEADING}>{t("media")}</h2>
                <p className="mt-2 mb-4 text-[13px] leading-normal font-semibold text-body">
                  {t("mediaSub")}
                </p>
                <ProductPhotosField
                  error={errors.images?.root?.message ?? errors.images?.message}
                />
              </section>

              <section className={CARD}>
                <h2 className={HEADING}>{to("t")}</h2>
                <p className="mt-2 mb-4 text-[13px] leading-normal font-semibold text-body">
                  {to("sub")}
                </p>
                <OptionsEditor />
              </section>
            </div>

            <div className={COLUMN}>
              <section className={cn(CARD, "grid grid-cols-1 gap-4")}>
                <h2 className={HEADING}>{t("org")}</h2>
                <StatusSwitch
                  label={t("vis")}
                  value={form.watch("status")}
                  onChange={(status) => {
                    form.setValue("status", status, { shouldDirty: true });
                    // Whether a photo is a must depends on this.
                    if (errors.images) void form.trigger("images");
                  }}
                />
                <MoneyInput
                  label={t("price")}
                  error={errors.price?.message}
                  registration={form.register("price")}
                />
                <SelectInput
                  label={t("cat")}
                  error={errors.category?.message}
                  registration={form.register("category")}
                >
                  <option value="" disabled>
                    {t("catPh")}
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.status === "live"
                        ? category.name[lang]
                        : `${category.name[lang]} (${ts("draft")})`}
                    </option>
                  ))}
                </SelectInput>
              </section>

              <BadgePicker
                badges={badges}
                error={errors.badge?.message}
                onManage={() => setManager("list")}
                onCreate={() => setManager("new")}
              />

              <CardPreview values={form.watch()} badges={badges} />
            </div>
          </div>
        </form>
      </FormProvider>

      {/* Beside the form, not in it: the dialog has a form of its own. */}
      {manager && (
        <BadgeManager
          start={manager}
          badges={badges}
          onChange={setBadges}
          onPick={(id) =>
            form.setValue("badge", String(id), { shouldDirty: true })
          }
          onRemoved={(id) => {
            if (form.getValues("badge") === String(id)) {
              form.setValue("badge", "", { shouldDirty: true });
            }
          }}
          onClose={() => setManager(null)}
        />
      )}

      {existing && canDelete && (
        <DangerZone
          body={t("dangerSub")}
          button={t("delBtn")}
          question={tp("delQ", {
            name: existing.values[lang === "ar" ? "nameAr" : "nameEn"],
          })}
          onDelete={() => deleteProduct(existing.id)}
          onDeleted={() => backToList(tp("del"))}
        />
      )}
    </div>
  );
}

/** The menu card as it will look, in either language. */
function CardPreview({
  values,
  badges,
}: {
  values: ProductValues;
  badges: BadgeChoice[];
}) {
  const t = useTranslations("admin.prodF");
  const tc = useTranslations("admin.c");
  const locale = useLocale();
  const [lang, setLang] = useState<"en" | "ar">(locale === "ar" ? "ar" : "en");

  const name = (lang === "ar" ? values.nameAr : values.nameEn) || t("pvName");
  const desc = (lang === "ar" ? values.descAr : values.descEn) || t("pvDesc");
  const dir = lang === "ar" ? "rtl" : "ltr";
  const badge = badges.find((one) => String(one.id) === values.badge) ?? null;

  // As on the menu: the default photo opens, and the price starts from the
  // options that are already picked.
  const images = [...values.images]
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
    .map((image) => image.src);
  const price = values.optionGroups.reduce(
    (sum, group) => {
      const picked =
        group.options.find((option) => option.isDefault) ?? group.options[0];
      return sum + (typedNumber(picked?.priceDelta) ?? 0);
    },
    typedNumber(values.price) ?? 0,
  );

  return (
    <section className="rounded-3xl border-4 border-ox bg-ox p-[18px] sh-6 shc-red">
      <div className="mb-3.5 flex items-center justify-between gap-2.5">
        <span className="text-[10.5px] font-extrabold tracking-[0.18em] text-yolk">
          {tc("preview")}
        </span>
        <span className="flex gap-1.5">
          {(["en", "ar"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={cn(
                "rounded-full px-[11px] pt-1.5 pb-1 text-[10px] font-extrabold tracking-[0.1em] transition-colors",
                lang === code ? "bg-yolk text-ox" : "bg-cream/16 text-cream",
              )}
            >
              {code === "en" ? "EN" : "ع"}
            </button>
          ))}
        </span>
      </div>

      <div
        dir={dir}
        lang={lang}
        className="relative grid gap-2.5 rounded-[22px] border-4 border-ox bg-cream2 p-3"
      >
        <ProductBadge badge={badge} lang={lang} />
        <ProductPhotos
          images={images}
          name={name}
          dir={dir}
          sizes="320px"
          className="aspect-[1.2] rounded-2xl border-[3px]"
        />
        <div className="display text-[22px] leading-[1.05] text-ox">{name}</div>
        <div className="min-h-[34px] text-[12.5px] leading-[1.4] font-medium text-body">
          {desc}
        </div>
        <div className="flex items-center justify-between gap-2 border-t-[3px] border-dashed border-ox/25 pt-2">
          <span className="display pt-1.5 text-[24px] leading-none text-red">
            {money(price, lang)}
          </span>
          <span className="rounded-full border-[3px] border-ox bg-yolk px-3.5 pt-[9px] pb-1.5 text-[10.5px] font-extrabold tracking-[0.12em] text-ox">
            {t("pvAdd")}
          </span>
        </div>
      </div>
    </section>
  );
}
