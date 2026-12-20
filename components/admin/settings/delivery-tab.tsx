"use client";

import { useNow } from "@/components/clock";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  deleteArea,
  orderAreas,
  saveArea,
  saveDeliveryRules,
} from "@/lib/actions/order-settings";
import type { AreaView, OrderSettingsView } from "@/lib/data/order-settings";
import type { BranchName } from "@/lib/data/branches";
import { useSubmit } from "@/lib/hooks/use-submit";
import { shopDay } from "@/lib/orders/schedule";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import { ChevronIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { LangTag } from "@/components/admin/ui";
import { PeriodPill, periodState, Switch } from "@/components/admin/switch";
import { Panel } from "./panel";

type Draft = {
  id: number | null;
  nameEn: string;
  nameAr: string;
  fee: string;
  branchId: number | null;
  active: boolean;
};

/** "12.5" → 12.5; anything else → NaN. Arabic digits are fine too. */
export function readAmount(text: string): number {
  const latin = text
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[٫,]/g, ".")
    .trim();
  return /^\d{1,6}(\.\d{1,2})?$/.test(latin) ? Number(latin) : NaN;
}

export function DeliveryTab({
  settings,
  areas,
  branches,
}: {
  settings: OrderSettingsView;
  areas: AreaView[];
  branches: BranchName[];
}) {
  const t = useTranslations("admin.settings.delivery");
  const tc = useTranslations("admin.c");
  const locale = useLocale();
  const now = useNow();
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);
  const lang = locale === "ar" ? "ar" : "en";
  const manyBranches = branches.length > 1;
  const branchName = (id: number | null) =>
    id === null ? t("nearestBranch") : (branches.find((b) => b.id === id)?.name[lang] ?? "—");
  // A new area starts with the only branch there is, if there is just one.
  const blank: Draft = {
    id: null,
    nameEn: "",
    nameAr: "",
    fee: "",
    branchId: branches.length === 1 ? branches[0].id : null,
    active: true,
  };

  // ── Areas ───────────────────────────────────────────────────────────────
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<AreaView | null>(null);
  const area = useSubmit((field) => setDraftError(field));
  const removal = useSubmit();
  const moving = useSubmit();

  const saveDraft = () => {
    if (!draft) return;
    const fee = readAmount(draft.fee);
    if (!draft.nameEn.trim()) return setDraftError("nameEn");
    if (!draft.nameAr.trim()) return setDraftError("nameAr");
    if (Number.isNaN(fee)) return setDraftError("fee");
    setDraftError(null);
    area.submit(
      () => saveArea({ ...draft, fee }),
      () => {
        setDraft(null);
        pushToast(t("areaSaved"));
        router.refresh();
      },
    );
  };

  const move = (index: number, by: -1 | 1) => {
    const ids = areas.map((a) => a.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + by, 0, id);
    moving.submit(() => orderAreas(ids), () => router.refresh());
  };

  // ── Free delivery ───────────────────────────────────────────────────────
  const [rules, setRules] = useState({
    freeDeliveryOverEnabled: settings.freeDeliveryOverEnabled,
    freeDeliveryOver: settings.freeDeliveryOver === null ? "" : String(settings.freeDeliveryOver),
    freeDeliveryPeriodEnabled: settings.freeDeliveryPeriodEnabled,
    freeDeliveryFrom: settings.freeDeliveryFrom ?? "",
    freeDeliveryUntil: settings.freeDeliveryUntil ?? "",
  });
  const [ruleErrors, setRuleErrors] = useState<Record<string, string>>({});
  const saving = useSubmit((field, message) => setRuleErrors({ [field]: message }));
  const today = shopDay(now);
  const period = periodState(
    rules.freeDeliveryPeriodEnabled,
    rules.freeDeliveryFrom || null,
    rules.freeDeliveryUntil || null,
    today,
  );

  // The amount rule never ends; a period may not have started, or be over.
  const freeState = rules.freeDeliveryOverEnabled ? "running" : period;

  const saveRules = () => {
    setRuleErrors({});
    const amount = rules.freeDeliveryOver.trim() ? readAmount(rules.freeDeliveryOver) : null;
    if (amount !== null && Number.isNaN(amount)) {
      setRuleErrors({ freeDeliveryOver: t("amountInvalid") });
      return;
    }
    saving.submit(
      () =>
        saveDeliveryRules({
          freeDeliveryOverEnabled: rules.freeDeliveryOverEnabled,
          freeDeliveryOver: amount,
          freeDeliveryPeriodEnabled: rules.freeDeliveryPeriodEnabled,
          freeDeliveryFrom: rules.freeDeliveryFrom || null,
          freeDeliveryUntil: rules.freeDeliveryUntil || null,
        }),
      () => {
        pushToast(t("rulesSaved"));
        router.refresh();
      },
    );
  };

  return (
    <>
      <Panel
        title={t("areasT")}
        subtitle={t("areasSub")}
        aside={
          !draft && (
            <button type="button" onClick={() => setDraft(blank)} className="btn btn-sm bg-red text-white sh-5 btn-lift">
              <PlusIcon />
              {t("addArea")}
            </button>
          )
        }
      >
        <div className="grid gap-2.5">
          {areas.length === 0 && !draft && (
            <p className="rounded-2xl border-[3px] border-dashed border-ox/30 p-4 text-[13.5px] font-bold text-body">
              {t("noAreas")}
            </p>
          )}

          {areas.map((row, index) =>
            draft?.id === row.id ? null : (
              <div
                key={row.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-2xl border-[3px] border-ox bg-white p-3",
                  !row.active && "opacity-60",
                )}
              >
                <div className="flex flex-none flex-col">
                  <button type="button" disabled={index === 0 || moving.busy} onClick={() => move(index, -1)} aria-label={t("up")} className="grid size-6 place-items-center rounded-md text-ox hover:bg-yolk disabled:opacity-25">
                    <ChevronIcon className="size-3 rotate-180" />
                  </button>
                  <button type="button" disabled={index === areas.length - 1 || moving.busy} onClick={() => move(index, 1)} aria-label={t("down")} className="grid size-6 place-items-center rounded-md text-ox hover:bg-yolk disabled:opacity-25">
                    <ChevronIcon className="size-3" />
                  </button>
                </div>
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <span className="truncate text-[14.5px] font-extrabold text-ox">
                    {locale === "ar" ? row.nameAr : row.nameEn}
                  </span>
                  <span className="text-[12px] font-semibold text-mut">
                    {locale === "ar" ? row.nameEn : row.nameAr} ·{" "}
                    {t("ordersN", { count: row.orders, n: formatNumber(row.orders, locale) })}
                  </span>
                  {manyBranches && (
                    <span className="justify-self-start rounded-full bg-ox px-2 pt-[3px] pb-px text-[11px] font-extrabold text-cream">
                      {branchName(row.branchId)}
                    </span>
                  )}
                </div>
                <span className="text-[15px] font-extrabold text-ox">
                  {row.fee === 0 ? t("free") : `${formatNumber(row.fee, locale)} ₪`}
                </span>
                {!row.active && <span className="status-pill bg-cream text-mut">{t("hidden")}</span>}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDraft({ id: row.id, nameEn: row.nameEn, nameAr: row.nameAr, fee: String(row.fee), branchId: row.branchId, active: row.active })}
                    aria-label={`${tc("edit")} — ${locale === "ar" ? row.nameAr : row.nameEn}`}
                    className="icon-btn bg-yolk text-ox hover:bg-ox hover:text-yolk"
                  >
                    <PencilIcon />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemoving(row)}
                    aria-label={`${tc("delete")} — ${locale === "ar" ? row.nameAr : row.nameEn}`}
                    className="icon-btn bg-white text-red hover:bg-red hover:text-white"
                  >
                    <TrashIcon />
                  </button>
                </div>
              </div>
            ),
          )}

          {draft && (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                saveDraft();
              }}
              className="grid gap-3 rounded-2xl border-4 border-ox bg-white p-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={<span className="flex items-center gap-2"><LangTag lang="en" />{t("nameEn")}</span>} error={draftError === "nameEn" ? t("nameRequired") : undefined}>
                  {(props) => <input {...props} dir="ltr" value={draft.nameEn} maxLength={80} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} placeholder="Ras Al-Joura" />}
                </Field>
                <Field label={<span className="flex items-center gap-2"><LangTag lang="ar" />{t("nameAr")}</span>} error={draftError === "nameAr" ? t("nameRequired") : undefined}>
                  {(props) => <input {...props} dir="rtl" value={draft.nameAr} maxLength={80} onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })} placeholder="رأس الجورة" />}
                </Field>
                <Field label={t("fee")} hint={t("feeHint")} error={draftError === "fee" ? t("amountInvalid") : undefined}>
                  {(props) => <input {...props} inputMode="decimal" dir="ltr" value={draft.fee} onChange={(e) => setDraft({ ...draft, fee: e.target.value })} placeholder="10" />}
                </Field>
                <Field label={t("branch")} hint={t("branchHint")} error={draftError === "branchId" ? t("branchGone") : undefined}>
                  {(props) => (
                    <select
                      {...props}
                      value={draft.branchId ?? ""}
                      onChange={(e) => setDraft({ ...draft, branchId: e.target.value ? Number(e.target.value) : null })}
                      className={cn(props.className, "field-select")}
                    >
                      <option value="">{t("nearestBranch")}</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name[lang]}
                          {!b.active ? ` (${t("branchClosed")})` : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Switch className="self-end" checked={draft.active} onChange={(active) => setDraft({ ...draft, active })} label={t("active")} description={t("activeSub")} />
              </div>
              <FormAlert message={area.error} />
              <div className="flex flex-wrap gap-2.5">
                <button type="submit" disabled={area.busy} className="btn btn-sm bg-red text-white sh-5 btn-lift disabled:opacity-70">
                  {area.busy ? tc("saving") : tc("save")}
                </button>
                <button type="button" onClick={() => { setDraft(null); setDraftError(null); }} className="btn btn-sm border-[3px] border-ox bg-white text-ox">
                  {tc("cancel")}
                </button>
              </div>
            </form>
          )}
          <FormAlert message={moving.error} />
        </div>
      </Panel>

      <Panel title={t("freeT")} subtitle={t("freeSub")} aside={<PeriodPill state={freeState} label={t(`state.${freeState}`)} />}>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            saveRules();
          }}
          className="grid gap-3"
        >
          <Switch
            checked={rules.freeDeliveryOverEnabled}
            onChange={(on) => setRules({ ...rules, freeDeliveryOverEnabled: on })}
            label={t("overT")}
            description={t("overSub")}
          />
          {rules.freeDeliveryOverEnabled && (
            <Field label={t("overAmount")} error={ruleErrors.freeDeliveryOver} className="max-w-[260px]">
              {(props) => <input {...props} inputMode="decimal" dir="ltr" value={rules.freeDeliveryOver} onChange={(e) => setRules({ ...rules, freeDeliveryOver: e.target.value })} placeholder="200" />}
            </Field>
          )}
          <Switch
            checked={rules.freeDeliveryPeriodEnabled}
            onChange={(on) => setRules({ ...rules, freeDeliveryPeriodEnabled: on })}
            label={t("periodT")}
            description={t("periodSub")}
          />
          {rules.freeDeliveryPeriodEnabled && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("from")} error={ruleErrors.freeDeliveryFrom}>
                {(props) => <input {...props} type="date" value={rules.freeDeliveryFrom} onChange={(e) => setRules({ ...rules, freeDeliveryFrom: e.target.value })} />}
              </Field>
              <Field label={t("until")} error={ruleErrors.freeDeliveryUntil}>
                {(props) => <input {...props} type="date" value={rules.freeDeliveryUntil} min={rules.freeDeliveryFrom || undefined} onChange={(e) => setRules({ ...rules, freeDeliveryUntil: e.target.value })} />}
              </Field>
            </div>
          )}
          <FormAlert message={saving.error} />
          <div>
            <button type="submit" disabled={saving.busy} className="btn btn-sm bg-red text-white sh-5 btn-lift disabled:opacity-70">
              {saving.busy ? tc("saving") : tc("saveChanges")}
            </button>
          </div>
        </form>
      </Panel>

      {removing && (
        <ConfirmDialog
          title={t("delQ", { name: locale === "ar" ? removing.nameAr : removing.nameEn })}
          body={t("delSub")}
          action={tc("delete")}
          busy={removal.busy}
          error={removal.error}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            removal.submit(
              () => deleteArea(removing.id),
              () => {
                setRemoving(null);
                pushToast(t("areaDeleted"));
                router.refresh();
              },
            )
          }
        />
      )}
    </>
  );
}
