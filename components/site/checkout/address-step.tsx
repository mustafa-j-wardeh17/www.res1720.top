"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatAgorot } from "@/lib/money";
import { ADDRESS_MAX } from "@/lib/schemas/checkout";
import { mapLink, useLocate } from "@/lib/hooks/use-locate";
import { newId, type SavedAddress } from "@/lib/store/customer";
import { cn, formatNumber } from "@/lib/utils";
import { Field } from "@/components/ui/field";
import {
  LocateIcon,
  PencilIcon,
  PinIcon,
  PlusIcon,
  TrashIcon,
  WarningIcon,
} from "@/components/ui/icons";
import type { CheckoutConfig } from "./types";

type Areas = CheckoutConfig["areas"];

/** Readings worse than this get a warning: describe the place in words. */
const ROUGH = 150;

export const blankAddress = (): SavedAddress => ({
  id: newId(),
  label: "home",
  areaId: null,
  details: "",
  location: null,
});

export interface AddressErrors {
  areaId?: string;
  address?: string;
}

/** The same checks the server makes, as message keys of `validation`. */
export function checkAddress(
  address: SavedAddress,
  areas: Areas,
): { areaId?: string; address?: string } {
  const errors: AddressErrors = {};
  if (!areas.some((a) => a.id === address.areaId)) errors.areaId = "areaRequired";
  const details = address.details.trim();
  if (!details) errors.address = "addrRequired";
  else if (details.length < 6) errors.address = "addrShort";
  else if (details.length > ADDRESS_MAX) errors.address = "addrLong";
  return errors;
}

export function AddressStep({
  areas,
  addresses,
  selectedId,
  onSelect,
  editing,
  setEditing,
  onSave,
  onRemove,
  errors,
}: {
  areas: Areas;
  addresses: SavedAddress[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  editing: SavedAddress | null;
  setEditing: (address: SavedAddress | null) => void;
  onSave: () => void;
  onRemove: (id: string) => void;
  errors: AddressErrors;
}) {
  const t = useTranslations("checkout");
  const tv = useTranslations("validation");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const areaOf = (id: number | null) => areas.find((a) => a.id === id);
  const labelOf = (label: string) =>
    label === "home" || label === "work" ? t(`labels.${label}`) : label;

  if (areas.length === 0) {
    return (
      <p className="rounded-2xl border-[3px] border-dashed border-ox/30 p-4 text-[14px] font-bold text-body">
        {t("noAreas")}
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      {!editing && addresses.length > 0 && (
        <div role="radiogroup" aria-label={t("addressT")} className="grid gap-2.5">
          {addresses.map((address) => {
            const area = areaOf(address.areaId);
            const on = address.id === selectedId;
            return (
              <div
                key={address.id}
                className={cn(
                  "relative rounded-[20px] border-4 p-3.5 transition-colors",
                  on ? "border-ox bg-yolk" : "border-ox/25 bg-white hover:border-ox/60",
                )}
              >
                <label className="flex cursor-pointer items-start gap-3 pe-20 has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-red">
                  <input
                    type="radio"
                    name="address"
                    checked={on}
                    onChange={() => onSelect(address.id)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "mt-0.5 grid size-6 flex-none place-items-center rounded-full border-[3px] border-ox",
                      on ? "bg-red" : "bg-white",
                    )}
                  >
                    {on && <span className="size-2 rounded-full bg-white" />}
                  </span>
                  <span className="grid min-w-0 gap-1">
                    <span className="flex flex-wrap items-center gap-2 text-[15px] font-extrabold text-ox">
                      {labelOf(address.label)}
                      {area ? (
                        <span className="rounded-full bg-ox px-2 pt-[3px] pb-px text-[11px] text-cream">
                          {area.name[lang]}
                        </span>
                      ) : (
                        <span className="rounded-full bg-red px-2 pt-[3px] pb-px text-[11px] text-white">
                          {t("areaGone")}
                        </span>
                      )}
                      {address.location && (
                        <PinIcon className="size-4 text-red" aria-label={t("pinned")} />
                      )}
                    </span>
                    <span className="text-[13.5px] leading-snug font-semibold break-words text-body">
                      {address.details}
                    </span>
                  </span>
                </label>
                <div className="absolute end-2.5 top-2.5 flex gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...address })}
                    aria-label={`${t("edit")} — ${labelOf(address.label)}`}
                    className="grid size-8 place-items-center rounded-full border-2 border-ox bg-white text-ox hover:bg-yolk"
                  >
                    <PencilIcon className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(address.id)}
                    aria-label={`${t("remove")} — ${labelOf(address.label)}`}
                    className="grid size-8 place-items-center rounded-full border-2 border-ox bg-white text-red hover:bg-red hover:text-white"
                  >
                    <TrashIcon className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setEditing(blankAddress())}
            className="flex items-center justify-center gap-2 rounded-[20px] border-4 border-dashed border-ox/40 p-3.5 text-[13px] font-extrabold tracking-[0.1em] text-ox hover:border-ox hover:bg-white"
          >
            <PlusIcon className="size-4" />
            {t("addAddress")}
          </button>
          {errors.areaId && !editing && (
            <p role="alert" className="field-error">
              {tv(errors.areaId)}
            </p>
          )}
        </div>
      )}

      {editing && (
        <AddressForm
          address={editing}
          areas={areas}
          onChange={setEditing}
          onSave={onSave}
          onCancel={addresses.length > 0 ? () => setEditing(null) : undefined}
          errors={errors}
        />
      )}
    </div>
  );
}

function AddressForm({
  address,
  areas,
  onChange,
  onSave,
  onCancel,
  errors,
}: {
  address: SavedAddress;
  areas: Areas;
  onChange: (address: SavedAddress) => void;
  onSave: () => void;
  onCancel?: () => void;
  errors: AddressErrors;
}) {
  const t = useTranslations("checkout");
  const tv = useTranslations("validation");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const { locate, busy, error } = useLocate();
  const custom = address.label !== "home" && address.label !== "work";
  const set = (patch: Partial<SavedAddress>) => onChange({ ...address, ...patch });

  return (
    <div className="grid gap-3.5 rounded-[22px] border-4 border-ox bg-white p-[clamp(14px,2vw,20px)]">
      <fieldset className="grid gap-2">
        <legend className="field-label mb-2">{t("labelT")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["home", "work"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={address.label === key}
              onClick={() => set({ label: key })}
              className={cn(
                "chip",
                address.label === key ? "bg-ox text-cream" : "bg-white text-ox",
              )}
            >
              {t(`labels.${key}`)}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={custom}
            onClick={() => !custom && set({ label: "" })}
            className={cn("chip", custom ? "bg-ox text-cream" : "bg-white text-ox")}
          >
            {t("labels.other")}
          </button>
        </div>
        {custom && (
          <input
            value={address.label}
            onChange={(e) => set({ label: e.target.value.slice(0, 30) })}
            placeholder={t("labelPh")}
            aria-label={t("labelT")}
            className="field mt-1"
            maxLength={30}
          />
        )}
      </fieldset>

      <Field label={t("area")} error={errors.areaId ? tv(errors.areaId) : undefined}>
        {(props) => (
          <select
            {...props}
            value={address.areaId ?? ""}
            onChange={(e) =>
              set({ areaId: e.target.value ? Number(e.target.value) : null })
            }
            className={cn(props.className, "field-select")}
          >
            <option value="">{t("areaPick")}</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name[lang]} —{" "}
                {area.fee === 0 ? t("free") : formatAgorot(area.fee, locale)}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field
        label={t("details")}
        hint={t("detailsHint")}
        error={errors.address ? tv(errors.address) : undefined}
      >
        {(props) => (
          <textarea
            {...props}
            value={address.details}
            onChange={(e) => set({ details: e.target.value })}
            placeholder={t("detailsPh")}
            rows={3}
            maxLength={ADDRESS_MAX}
            autoComplete="street-address"
            className={cn(props.className, "field-area")}
          />
        )}
      </Field>

      <div className="grid gap-2 rounded-2xl bg-cream2 p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => locate((location) => set({ location }))}
            disabled={busy}
            className="btn btn-sm bg-ox text-cream disabled:opacity-70"
          >
            {busy ? (
              <span aria-hidden className="size-4 animate-spin rounded-full border-[3px] border-cream border-t-transparent" />
            ) : (
              <LocateIcon className="size-4" />
            )}
            {busy ? t("locating") : address.location ? t("relocate") : t("locate")}
          </button>
          {address.location && (
            <>
              <a
                href={mapLink(address.location)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] font-extrabold text-ox underline decoration-red decoration-2 underline-offset-4"
              >
                {t("viewMap")}
              </a>
              <button
                type="button"
                onClick={() => set({ location: null })}
                className="text-[13px] font-extrabold text-red-ink hover:text-ox"
              >
                {t("unpin")}
              </button>
            </>
          )}
        </div>
        <p className="text-[12.5px] leading-snug font-semibold text-body" aria-live="polite">
          {error
            ? t(`locateErr.${error}`)
            : address.location
              ? t("pinnedAt", { m: formatNumber(address.location.accuracy, locale) })
              : t("locateHint")}
        </p>
        {address.location && address.location.accuracy > ROUGH && (
          <p className="flex items-start gap-2 text-[12.5px] font-bold text-ox">
            <WarningIcon className="mt-px size-4 flex-none text-red" />
            {t("rough")}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={onSave} className="btn btn-md bg-red text-white sh-4 btn-lift">
          {t("saveAddress")}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-md border-[3px] border-ox bg-white text-ox">
            {t("cancel")}
          </button>
        )}
      </div>
    </div>
  );
}
