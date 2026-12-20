"use client";

import { useTranslations } from "next-intl";
import {
  ACTIONS,
  permissionsFrom,
  RESOURCES,
  withAction,
  type Grant,
  type Permissions,
  type Resource,
} from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import { CheckIcon } from "@/components/ui/icons";

const ALL: Grant = { read: true, write: true, edit: true, delete: true };
const NONE: Grant = { read: false, write: false, edit: false, delete: false };

/** One box per part of the console, one tick per thing to do in it. */
export function PermissionGrid({
  value,
  onChange,
}: {
  value: Permissions;
  onChange: (next: Permissions) => void;
}) {
  const t = useTranslations("admin.users");
  const set = (resource: Resource, grant: Grant) =>
    onChange({ ...value, [resource]: grant });

  const presets = [
    { label: t("presetAll"), make: () => permissionsFrom(() => true) },
    {
      label: t("presetRead"),
      make: () => permissionsFrom((_, action) => action === "read"),
    },
    { label: t("presetNone"), make: () => permissionsFrom(() => false) },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {presets.map(({ label, make }) => (
          <button
            key={label}
            type="button"
            onClick={() => onChange(make())}
            className="chip bg-cream text-ox hover:bg-yolk"
          >
            {label}
          </button>
        ))}
      </div>

      <dl className="flex flex-wrap gap-x-5 gap-y-1.5 rounded-2xl border-[3px] border-dashed border-ox/35 px-4 pt-3 pb-2.5 text-[12.5px] font-semibold text-body">
        {ACTIONS.map((action) => (
          <div key={action} className="flex gap-1.5">
            <dt className="font-extrabold text-ox">
              {t(`actions.${action}`)}:
            </dt>
            <dd>{t(`actionSub.${action}`)}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-3">
        {RESOURCES.map((resource) => {
          const grant = value[resource];
          const full = ACTIONS.every((action) => grant[action]);
          const name = t(`resources.${resource}`);
          return (
            <div
              key={resource}
              role="group"
              aria-label={name}
              className={cn(
                "grid gap-3.5 rounded-[20px] border-[3px] border-ox p-4 transition-colors",
                grant.read ? "bg-white" : "bg-cream",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="display text-[21px] leading-none text-ox">
                    {name}
                  </h3>
                  <p className="mt-1.5 text-[12.5px] leading-normal font-semibold text-body">
                    {t(`resourceSub.${resource}`)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={full}
                  aria-label={t("allOf", { resource: name })}
                  onClick={() => set(resource, full ? NONE : ALL)}
                  className={cn(
                    "flex-none rounded-[14px] border-[3px] border-ox px-4 pt-2 pb-1 text-[12.5px] font-extrabold text-ox transition-colors hover:bg-yolk",
                    full ? "bg-yolk" : "bg-cream2",
                  )}
                >
                  {t("all")}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {ACTIONS.map((action) => (
                  <Tick
                    key={action}
                    checked={grant[action]}
                    label={t(`actions.${action}`)}
                    danger={action === "delete"}
                    onChange={(on) =>
                      set(resource, withAction(grant, action, on))
                    }
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Tick({
  checked,
  label,
  danger,
  onChange,
}: {
  checked: boolean;
  label: string;
  danger: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-[14px] border-[3px] border-ox/25 bg-cream2 py-1.5 ps-1.5 pe-3.5 text-[13px] font-extrabold text-ox transition-colors select-none hover:border-ox has-checked:border-ox has-checked:bg-mint has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-red">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cn(
          "grid size-[26px] flex-none place-items-center rounded-[9px] border-[3px] border-ox bg-white text-transparent transition-colors",
          danger
            ? "peer-checked:bg-red peer-checked:text-white"
            : "peer-checked:bg-grass peer-checked:text-ox",
        )}
      >
        <CheckIcon className="size-[15px]" />
      </span>
      <span className="pt-1">{label}</span>
    </label>
  );
}
