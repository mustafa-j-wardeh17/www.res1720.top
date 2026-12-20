"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import {
  deleteBranch,
  orderBranches,
  saveBranch,
  setBranchActive,
} from "@/lib/actions/branches";
import type { BranchView } from "@/lib/data/branches";
import { branchErrors, branchSchema, readLocation } from "@/lib/schemas/branch";
import { mapLink, useLocate } from "@/lib/hooks/use-locate";
import { formatAgorot } from "@/lib/money";
import { useSubmit } from "@/lib/hooks/use-submit";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber, weekDayName } from "@/lib/utils";
import { hoursLine } from "@/lib/hours";
import type { WeekDay } from "@/lib/generated/prisma/enums";
import { Field, FieldError, FormAlert } from "@/components/ui/field";
import {
  ChevronIcon,
  LocateIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  StoreIcon,
  TrashIcon,
} from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { LangTag, PageHead } from "@/components/admin/ui";
import { Switch } from "@/components/admin/switch";

interface Draft {
  id: number | null;
  nameEn: string;
  nameAr: string;
  addressEn: string;
  addressAr: string;
  phone: string;
  whatsapp: string;
  /** "31.5326, 35.0998", or a Google Maps link pasted in. */
  location: string;
  dayStart: WeekDay;
  dayEnd: WeekDay;
  opensAt: string;
  closesAt: string;
  active: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
}

/** The week as the shop counts it, Saturday first. */
const WEEK: WeekDay[] = ["saturday", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday"];

/** A new branch: empty, with the first branch's hours to start from. */
const blankFrom = (first: BranchView | undefined): Draft => ({
  id: null,
  nameEn: "",
  nameAr: "",
  addressEn: "",
  addressAr: "",
  phone: "",
  whatsapp: "",
  location: "",
  dayStart: first?.dayStart ?? "saturday",
  dayEnd: first?.dayEnd ?? "thursday",
  opensAt: first?.opensAt ?? "10:00",
  closesAt: first?.closesAt ?? "00:00",
  active: true,
  deliveryEnabled: true,
  pickupEnabled: true,
});

const draftOf = (b: BranchView): Draft => ({
  id: b.id,
  nameEn: b.nameEn,
  nameAr: b.nameAr,
  addressEn: b.addressEn,
  addressAr: b.addressAr,
  phone: b.phone,
  whatsapp: b.whatsapp,
  location:
    b.latitude !== null && b.longitude !== null ? `${b.latitude}, ${b.longitude}` : "",
  dayStart: b.dayStart,
  dayEnd: b.dayEnd,
  opensAt: b.opensAt,
  closesAt: b.closesAt,
  active: b.active,
  deliveryEnabled: b.deliveryEnabled,
  pickupEnabled: b.pickupEnabled,
});

/** After a refused save: the first field that needs fixing, in view. */
const focusFirstError = () =>
  requestAnimationFrame(() => {
    const first = document.querySelector<HTMLElement>(
      '#branch-form [aria-invalid="true"]',
    );
    first?.focus();
    first?.scrollIntoView({ block: "center", behavior: "smooth" });
  });

/**
 * The shop's branches: where orders are cooked, which kinds of order each one
 * takes, and how its day is going. Owner only.
 */
export function BranchesView({ branches }: { branches: BranchView[] }) {
  const t = useTranslations("admin.branches");
  const tv = useTranslations("admin.validation");
  const tc = useTranslations("admin.c");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);

  const [draft, setDraft] = useState<Draft | null>(null);
  /** Each field's message; the form shows every problem at once. */
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [removing, setRemoving] = useState<BranchView | null>(null);
  // The server's own check can still refuse one field (a name already used).
  const saving = useSubmit((field, message) => {
    setErrors({ [field]: message });
    focusFirstError();
  });
  const removal = useSubmit();
  const moving = useSubmit();
  const toggling = useSubmit();
  const { locate, busy: locating, error: locateError } = useLocate();

  const nameOf = (b: { nameEn: string; nameAr: string }) =>
    lang === "ar" ? b.nameAr : b.nameEn;

  const save = () => {
    if (!draft) return;
    // The same rules the server applies (lib/schemas/branch.ts).
    const checked = branchSchema(tv).safeParse(draft);
    if (!checked.success) {
      setErrors(branchErrors(checked.error.issues));
      focusFirstError();
      return;
    }
    setErrors({});
    saving.submit(
      () => saveBranch(draft),
      () => {
        setDraft(null);
        pushToast(t("saved"));
        router.refresh();
      },
    );
  };

  const openForm = (next: Draft | null) => {
    setDraft(next);
    setErrors({});
  };

  const move = (index: number, by: -1 | 1) => {
    const ids = branches.map((b) => b.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + by, 0, id);
    moving.submit(() => orderBranches(ids), () => router.refresh());
  };

  const toggle = (b: BranchView) =>
    toggling.submit(
      () => setBranchActive(b.id, !b.active),
      () => {
        pushToast(t(b.active ? "nowClosed" : "nowOpen", { name: nameOf(b) }));
        router.refresh();
      },
    );

  /** Changing a field clears its message; the rest wait for the next save. */
  const set = (patch: Partial<Draft>) => {
    if (!draft) return;
    setDraft({ ...draft, ...patch });
    const touched = Object.keys(patch) as (keyof Draft)[];
    if (touched.some((key) => errors[key])) {
      setErrors((now) => {
        const next = { ...now };
        for (const key of touched) delete next[key];
        // Either switch on puts "delivers or takes pickups" right.
        if (touched.includes("pickupEnabled")) delete next.deliveryEnabled;
        return next;
      });
    }
  };
  const required = <span aria-hidden className="text-red">*</span>;

  const form = draft && (
    <form
      id="branch-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="grid gap-4 rounded-3xl border-4 border-ox bg-white p-[clamp(16px,2vw,24px)] sh-6"
    >
      <div className="grid gap-1">
        <h2 className="display text-[26px] leading-none text-ox">
          {draft.id ? t("editT") : t("newT")}
        </h2>
        <p className="text-[13px] font-semibold text-body">{t("allRequired")}</p>
      </div>
      {Object.keys(errors).length > 1 && (
        <FormAlert message={t("fixFields", { n: formatNumber(Object.keys(errors).length, locale) })} />
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={<span className="flex items-center gap-2"><LangTag lang="en" />{t("nameEn")}{required}</span>}
          error={errors.nameEn}
        >
          {(props) => <input {...props} required dir="ltr" value={draft.nameEn} maxLength={80} onChange={(e) => set({ nameEn: e.target.value })} placeholder="Hebron — Ein Sarah" />}
        </Field>
        <Field
          label={<span className="flex items-center gap-2"><LangTag lang="ar" />{t("nameAr")}{required}</span>}
          error={errors.nameAr}
        >
          {(props) => <input {...props} required dir="rtl" value={draft.nameAr} maxLength={80} onChange={(e) => set({ nameAr: e.target.value })} placeholder="الخليل — عين سارة" />}
        </Field>
        <Field label={<span className="flex items-center gap-2"><LangTag lang="en" />{t("addressEn")}{required}</span>} error={errors.addressEn}>
          {(props) => <input {...props} required dir="ltr" value={draft.addressEn} maxLength={255} onChange={(e) => set({ addressEn: e.target.value })} placeholder="Ein Sarah St., next to …" />}
        </Field>
        <Field label={<span className="flex items-center gap-2"><LangTag lang="ar" />{t("addressAr")}{required}</span>} error={errors.addressAr}>
          {(props) => <input {...props} required dir="rtl" value={draft.addressAr} maxLength={255} onChange={(e) => set({ addressAr: e.target.value })} placeholder="شارع عين سارة، بجانب …" />}
        </Field>
        <Field label={<>{t("phone")}{required}</>} hint={t("phoneHint")} error={errors.phone}>
          {(props) => <input {...props} required dir="ltr" type="tel" autoComplete="off" inputMode="tel" value={draft.phone} maxLength={30} onChange={(e) => set({ phone: e.target.value })} placeholder="+970 2 222 0000" />}
        </Field>
        <Field label={<>{t("whatsapp")}{required}</>} hint={t("whatsappHint")} error={errors.whatsapp}>
          {(props) => <input {...props} required dir="ltr" type="tel" autoComplete="off" inputMode="tel" value={draft.whatsapp} maxLength={24} onChange={(e) => set({ whatsapp: e.target.value })} placeholder="970569470288" />}
        </Field>
      </div>

      <div className="grid gap-2 rounded-2xl bg-cream2 p-3.5">
        <Field
          label={<>{t("location")}{required}</>}
          hint={t("locationHint")}
          error={errors.location}
        >
          {(props) => <input {...props} required dir="ltr" value={draft.location} onChange={(e) => set({ location: e.target.value })} placeholder="31.5326, 35.0998" />}
        </Field>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={locating}
            onClick={() => locate((p) => set({ location: `${p.lat}, ${p.lng}` }))}
            className="btn btn-sm bg-ox text-cream disabled:opacity-70"
          >
            <LocateIcon className="size-4" />
            {locating ? t("locating") : t("useHere")}
          </button>
          {(() => {
            const point = readLocation(draft.location);
            return point && !errors.location ? (
              <a href={mapLink(point)} target="_blank" rel="noopener noreferrer" className="text-[13px] font-extrabold text-ox underline decoration-red decoration-2 underline-offset-4">
                {t("viewMap")}
              </a>
            ) : null;
          })()}
          <span className="text-[12.5px] font-semibold text-body" aria-live="polite">
            {locateError ? t("locateFailed") : t("useHereHint")}
          </span>
        </div>
      </div>

      <fieldset className="grid gap-2 rounded-2xl bg-cream2 p-3.5">
        <legend className="field-label mb-1">{t("hours")}</legend>
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(140px,1fr))]">
          {(["dayStart", "dayEnd"] as const).map((key) => (
            <Field key={key} label={<>{t(key)}{required}</>} error={errors[key]}>
              {(props) => (
                <select {...props} required value={draft[key]} onChange={(e) => set({ [key]: e.target.value as WeekDay })} className={cn(props.className, "field-select")}>
                  {WEEK.map((day) => (
                    <option key={day} value={day}>{weekDayName(day, locale, "long")}</option>
                  ))}
                </select>
              )}
            </Field>
          ))}
          {(["opensAt", "closesAt"] as const).map((key) => (
            <Field key={key} label={<>{t(key)}{required}</>} error={errors[key]}>
              {(props) => <input {...props} required type="time" step={60} dir="ltr" value={draft[key]} onChange={(e) => set({ [key]: e.target.value.slice(0, 5) })} />}
            </Field>
          ))}
        </div>
        <p className="text-[12.5px] font-semibold text-body">{t("hoursHint")}</p>
      </fieldset>

      <div className="grid gap-2">
        <div className="grid gap-2.5 md:grid-cols-3">
          <Switch checked={draft.active} onChange={(active) => set({ active })} label={t("active")} description={t("activeSub")} />
          <Switch checked={draft.deliveryEnabled} onChange={(deliveryEnabled) => set({ deliveryEnabled })} label={t("delivery")} description={t("deliverySub")} />
          <Switch checked={draft.pickupEnabled} onChange={(pickupEnabled) => set({ pickupEnabled })} label={t("pickup")} description={t("pickupSub")} />
        </div>
        <FieldError message={errors.deliveryEnabled} />
      </div>

      <FormAlert message={saving.error} />
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" disabled={saving.busy} className="btn btn-sm bg-red text-white sh-5 btn-lift disabled:opacity-70">
          {saving.busy ? tc("saving") : tc("save")}
        </button>
        <button type="button" onClick={() => openForm(null)} className="btn btn-sm border-[3px] border-ox bg-white text-ox">
          {tc("cancel")}
        </button>
      </div>
    </form>
  );

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead
        title={t("t")}
        subtitle={t("sub")}
        actions={
          !draft && (
            <button type="button" onClick={() => openForm(blankFrom(branches[0]))} className="btn btn-sm bg-red text-white sh-5 btn-lift">
              <PlusIcon />
              {t("newBtn")}
            </button>
          )
        }
      />

      <div className="grid gap-2 rounded-[22px] border-4 border-dashed border-ox/35 bg-cream2 p-4 text-[13px] leading-relaxed font-semibold text-body">
        <p>{t("howT")}</p>
        <ul className="grid list-disc gap-1 ps-5">
          <li>{t("how1")}</li>
          <li>{t("how2")}</li>
          <li>
            {t.rich("how3", {
              staff: (chunks) => <Link href="/dashboard/users" className="font-extrabold text-ox underline decoration-red decoration-2 underline-offset-4">{chunks}</Link>,
              areas: (chunks) => <Link href="/dashboard/settings?tab=delivery" className="font-extrabold text-ox underline decoration-red decoration-2 underline-offset-4">{chunks}</Link>,
            })}
          </li>
        </ul>
      </div>

      {draft && !draft.id && form}
      <FormAlert message={moving.error ?? toggling.error} />

      <div className="grid gap-3">
        {branches.length === 0 && !draft && (
          <p className="rounded-3xl border-4 border-dashed border-ox/30 p-6 text-center text-[14px] font-bold text-body">
            {t("none")}
          </p>
        )}
        {branches.map((b, index) =>
          draft?.id === b.id ? (
            <div key={b.id}>{form}</div>
          ) : (
            <article
              key={b.id}
              className={cn(
                "grid gap-4 rounded-3xl border-4 border-ox bg-cream2 p-[clamp(14px,1.8vw,20px)] sh-6",
                !b.active && "opacity-75",
              )}
            >
              <div className="flex flex-wrap items-start gap-3">
                <div className="flex flex-none flex-col">
                  <button type="button" disabled={index === 0 || moving.busy} onClick={() => move(index, -1)} aria-label={t("up")} className="grid size-7 place-items-center rounded-md text-ox hover:bg-yolk disabled:opacity-25">
                    <ChevronIcon className="size-3 rotate-180" />
                  </button>
                  <button type="button" disabled={index === branches.length - 1 || moving.busy} onClick={() => move(index, 1)} aria-label={t("down")} className="grid size-7 place-items-center rounded-md text-ox hover:bg-yolk disabled:opacity-25">
                    <ChevronIcon className="size-3" />
                  </button>
                </div>
                <span aria-hidden className="grid size-12 flex-none place-items-center rounded-2xl border-[3px] border-ox bg-yolk text-ox">
                  <StoreIcon />
                </span>
                <div className="grid min-w-0 flex-1 gap-1">
                  <h2 className="flex flex-wrap items-center gap-2">
                    <span className="display text-[26px] leading-none text-ox">{nameOf(b)}</span>
                    <span className={cn("status-pill", b.active ? "bg-mint text-ox" : "bg-white text-red")}>
                      {t(b.active ? "open" : "closed")}
                    </span>
                    {b.active && !b.deliveryEnabled && <span className="status-pill bg-cream text-ox">{t("noDelivery")}</span>}
                    {b.active && !b.pickupEnabled && <span className="status-pill bg-cream text-ox">{t("noPickup")}</span>}
                  </h2>
                  <p className="text-[13px] font-semibold text-body">
                    {(lang === "ar" ? b.addressAr : b.addressEn) || t("noAddress")}
                    {b.phone && <> · <bdi dir="ltr">{b.phone}</bdi></>}
                  </p>
                  <p className="text-[12.5px] font-extrabold tracking-[0.04em] text-ox">
                    {hoursLine(b, locale, t("midnight"))}
                  </p>
                  {b.latitude !== null && b.longitude !== null ? (
                    <a href={mapLink({ lat: b.latitude, lng: b.longitude })} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 justify-self-start text-[12.5px] font-extrabold text-ox underline decoration-red decoration-2 underline-offset-4">
                      <PinIcon className="size-3.5 text-red" />
                      {t("viewMap")}
                    </a>
                  ) : (
                    <p className="text-[12.5px] font-extrabold text-red">{t("noLocation")}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={toggling.busy} onClick={() => toggle(b)} className={cn("btn btn-sm border-[3px] border-ox disabled:opacity-60", b.active ? "bg-white text-ox" : "bg-grass text-ox")}>
                    {t(b.active ? "close" : "reopen")}
                  </button>
                  <button type="button" onClick={() => openForm(draftOf(b))} aria-label={`${tc("edit")} — ${nameOf(b)}`} className="icon-btn bg-yolk text-ox hover:bg-ox hover:text-yolk">
                    <PencilIcon />
                  </button>
                  <button type="button" onClick={() => setRemoving(b)} aria-label={`${tc("delete")} — ${nameOf(b)}`} className="icon-btn bg-white text-red hover:bg-red hover:text-white">
                    <TrashIcon />
                  </button>
                </div>
              </div>

              <dl className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]">
                {[
                  { label: t("sWaiting"), value: formatNumber(b.stats.waiting, locale), hot: b.stats.waiting > 0, href: `/dashboard/orders?tab=new&branch=${b.id}` },
                  { label: t("sCooking"), value: formatNumber(b.stats.inProgress, locale), href: `/dashboard/orders?branch=${b.id}` },
                  { label: t("sToday"), value: formatNumber(b.stats.ordersToday, locale), href: `/dashboard?branch=${b.id}` },
                  { label: t("sRevenue"), value: formatAgorot(b.stats.revenueToday, locale), href: `/dashboard?branch=${b.id}` },
                  { label: t("sAreas"), value: formatNumber(b.stats.areas, locale), href: "/dashboard/settings?tab=delivery" },
                  { label: t("sStaff"), value: formatNumber(b.stats.staff, locale), href: "/dashboard/users" },
                ].map((stat) => (
                  <Link key={stat.label} href={stat.href} className={cn("grid gap-0.5 rounded-2xl border-[3px] border-ox px-3 pt-2.5 pb-2 transition-colors hover:bg-yolk", stat.hot ? "bg-yolk" : "bg-white")}>
                    <dt className="text-[10.5px] font-extrabold tracking-[0.14em] text-mut">{stat.label}</dt>
                    <dd className={cn("display text-[24px] leading-none", stat.hot ? "text-red" : "text-ox")}>{stat.value}</dd>
                  </Link>
                ))}
              </dl>
            </article>
          ),
        )}
      </div>

      {removing && (
        <ConfirmDialog
          title={t("delQ", { name: nameOf(removing) })}
          body={removing.stats.ordersEver > 0 ? t("delInUse", { n: formatNumber(removing.stats.ordersEver, locale) }) : t("delSub")}
          action={tc("delete")}
          busy={removal.busy}
          error={removal.error}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            removal.submit(
              () => deleteBranch(removing.id),
              () => {
                setRemoving(null);
                pushToast(t("deleted"));
                router.refresh();
              },
            )
          }
        />
      )}
    </div>
  );
}
