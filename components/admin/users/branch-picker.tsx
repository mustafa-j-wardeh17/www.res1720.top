"use client";

import { useLocale, useTranslations } from "next-intl";
import type { BranchName } from "@/lib/data/branches";
import { CheckIcon } from "@/components/ui/icons";
import { Switch } from "@/components/admin/switch";

/**
 * Where a staff member works: every branch (also those opened later), or the
 * ones ticked here. Their permissions apply inside those branches only.
 */
export function BranchPicker({
  branches,
  all,
  ids,
  onChange,
  error,
}: {
  branches: BranchName[];
  all: boolean;
  ids: number[];
  onChange: (next: { all: boolean; ids: number[] }) => void;
  error?: string;
}) {
  const t = useTranslations("admin.users");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const toggle = (id: number, on: boolean) =>
    onChange({
      all,
      ids: on ? [...ids, id] : ids.filter((other) => other !== id),
    });

  return (
    <div className="grid gap-3">
      <Switch
        checked={all}
        onChange={(on) => onChange({ all: on, ids })}
        label={t("branchesAll")}
        description={t("branchesAllSub")}
      />

      {!all && (
        <div
          role="group"
          aria-label={t("branches")}
          aria-describedby={error ? "branch-picker-error" : undefined}
          className="flex flex-wrap gap-2"
        >
          {branches.length === 0 && (
            <p className="text-[13px] font-semibold text-body">
              {t("branchesNone")}
            </p>
          )}
          {branches.map((branch) => (
            <label
              key={branch.id}
              className="flex cursor-pointer items-center gap-2 rounded-[14px] border-[3px] border-ox/25 bg-cream2 py-1.5 ps-1.5 pe-3.5 text-[13px] font-extrabold text-ox transition-colors select-none hover:border-ox has-checked:border-ox has-checked:bg-mint has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-red"
            >
              <input
                type="checkbox"
                checked={ids.includes(branch.id)}
                onChange={(event) => toggle(branch.id, event.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className="grid size-[26px] flex-none place-items-center rounded-[9px] border-[3px] border-ox bg-white text-transparent transition-colors peer-checked:bg-grass peer-checked:text-ox"
              >
                <CheckIcon className="size-[15px]" />
              </span>
              <span className="pt-1">{branch.name[lang]}</span>
              {!branch.active && (
                <span className="status-pill bg-cream text-mut">
                  {t("branchClosed")}
                </span>
              )}
            </label>
          ))}
        </div>
      )}

      {error && (
        <p id="branch-picker-error" role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
