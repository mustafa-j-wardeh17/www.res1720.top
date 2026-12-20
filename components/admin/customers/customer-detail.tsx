"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { updateCustomer } from "@/lib/actions/customers";
import type { CustomerDetail } from "@/lib/data/orders";
import { useSubmit } from "@/lib/hooks/use-submit";
import { formatAgorot } from "@/lib/money";
import { displayPhone, whatsappNumber } from "@/lib/phone";
import { useUi } from "@/lib/store/ui";
import { formatDate, formatNumber } from "@/lib/utils";
import { waLink } from "@/lib/whatsapp";
import { Field, FormAlert } from "@/components/ui/field";
import { BackIcon, PhoneIcon, WhatsappIcon } from "@/components/ui/icons";
import { useCan, useCurrentUser } from "@/components/admin/current-user";
import { OrderRows } from "@/components/admin/orders/order-parts";

export function CustomerDetailView({ customer }: { customer: CustomerDetail }) {
  const t = useTranslations("admin.customers");
  const tc = useTranslations("admin.c");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const can = useCan();
  const user = useCurrentUser();
  const pushToast = useUi((s) => s.pushToast);
  const editable = can("customers", "edit");

  const [name, setName] = useState(customer.name);
  const [percent, setPercent] = useState(String(customer.discountPercent));
  const [notes, setNotes] = useState(customer.notes ?? "");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const saving = useSubmit((field) => setFieldError(field));

  const tiles = [
    { label: t("kOrders"), value: formatNumber(customer.orders, locale) },
    { label: t("kSpent"), value: formatAgorot(customer.spent, locale) },
    { label: t("kAverage"), value: formatAgorot(customer.averageTicket, locale) },
    { label: t("kFirst"), value: customer.firstOrderAt ? formatDate(customer.firstOrderAt, locale) : "—" },
  ];

  const save = () => {
    const value = percent.trim() === "" ? 0 : Number(percent);
    if (!Number.isInteger(value) || value < 0 || value > 90) return setFieldError("discountPercent");
    if (name.trim().length < 2) return setFieldError("name");
    setFieldError(null);
    saving.submit(
      () => updateCustomer({ id: customer.id, name: name.trim(), discountPercent: value, notes }),
      () => {
        pushToast(t("saved"));
        router.refresh();
      },
    );
  };

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <div className="grid gap-2">
        <Link href="/dashboard/customers" className="flex items-center gap-1.5 text-[12px] font-extrabold tracking-[0.12em] text-mut hover:text-ox">
          <BackIcon className="size-4 rtl:-scale-x-100" /> {t("back")}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="display text-[clamp(34px,4.2vw,54px)] leading-[0.94] text-ox">{customer.name}</h1>
            <p dir="ltr" className="mt-1 text-start text-[15px] font-bold text-body rtl:text-end">
              {displayPhone(customer.phone, locale)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`tel:${customer.phone}`} className="btn btn-sm border-[3px] border-ox bg-white text-ox"><PhoneIcon className="size-4" />{t("call")}</a>
            <a href={waLink(whatsappNumber(customer.phone))} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-wa text-wa-ink"><WhatsappIcon className="size-4" />{t("whatsapp")}</a>
          </div>
        </div>
      </div>

      <div className="grid gap-[clamp(12px,1.4vw,18px)] [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
        {tiles.map((tile) => (
          <div key={tile.label} className="grid gap-2 rounded-3xl border-4 border-ox bg-cream2 p-4 sh-5">
            <span className="text-[11px] font-extrabold tracking-[0.18em] text-ox">{tile.label}</span>
            <span className="display text-[clamp(26px,2.6vw,36px)] leading-none text-ox">{tile.value}</span>
          </div>
        ))}
      </div>

      <div className="grid items-start gap-[clamp(14px,1.8vw,20px)] xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <div className="adm-panel sh-7">
          <div className="border-b-4 border-ox bg-cream px-5 py-4">
            <h2 className="display text-[24px] leading-none text-ox">{t("ordersT")}</h2>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[820px]">
              <OrderRows
                rows={customer.orders_}
                showCustomer={false}
                showBranch={user.branches.all || user.branches.ids.length > 1}
              />
            </div>
          </div>
        </div>

        <div className="grid gap-[clamp(14px,1.8vw,20px)]">
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            className="grid gap-3 rounded-3xl border-4 border-ox bg-cream2 p-[clamp(16px,2vw,22px)] sh-6"
          >
            <h2 className="display text-[24px] leading-none text-ox">{t("perkT")}</h2>
            <p className="text-[13px] font-semibold text-body">{t("perkSub")}</p>
            <Field label={t("percent")} hint={t("percentHint")} error={fieldError === "discountPercent" ? t("percentInvalid") : undefined}>
              {(props) => (
                <input {...props} disabled={!editable} inputMode="numeric" dir="ltr" value={percent} maxLength={2} onChange={(e) => setPercent(e.target.value.replace(/\D/g, ""))} className={`${props.className} max-w-[140px]`} />
              )}
            </Field>
            <Field label={t("name")} error={fieldError === "name" ? t("nameInvalid") : undefined}>
              {(props) => <input {...props} disabled={!editable} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label={t("notes")} hint={t("notesHint")}>
              {(props) => <textarea {...props} disabled={!editable} value={notes} maxLength={500} rows={3} onChange={(e) => setNotes(e.target.value)} className={`${props.className} field-area`} />}
            </Field>
            <FormAlert message={saving.error} />
            {editable && (
              <button type="submit" disabled={saving.busy} className="btn btn-sm justify-self-start bg-red text-white sh-5 btn-lift disabled:opacity-70">
                {saving.busy ? tc("saving") : tc("saveChanges")}
              </button>
            )}
          </form>

          {customer.areas.length > 0 && (
            <div className="grid gap-2.5 rounded-3xl border-4 border-ox bg-cream2 p-[clamp(16px,2vw,22px)] sh-6">
              <h2 className="display text-[24px] leading-none text-ox">{t("areasT")}</h2>
              <ul className="grid gap-1.5">
                {customer.areas.map((area) => (
                  <li key={area.en} className="flex justify-between gap-3 text-[14px] font-bold text-ox">
                    <span>{area[lang]}</span>
                    <span className="text-mut">{t("ordersN", { count: area.orders, n: formatNumber(area.orders, locale) })}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {customer.cancelled > 0 && (
            <p className="text-[13px] font-bold text-body">{t("cancelledN", { count: customer.cancelled, n: formatNumber(customer.cancelled, locale) })}</p>
          )}
        </div>
      </div>
    </div>
  );
}
