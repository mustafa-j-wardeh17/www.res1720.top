"use client";

import { useLocale, useTranslations } from "next-intl";
import { endDevice, endOtherDevices } from "@/lib/actions/account";
import type { Device } from "@/lib/data/users";
import { useSubmit } from "@/lib/hooks/use-submit";
import { useUi } from "@/lib/store/ui";
import { formatMoment } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { LogoutIcon } from "@/components/ui/icons";
import { Panel } from "./panel";

/** First match wins: Edge and Opera also call themselves Chrome, and Chrome
    calls itself Safari. */
const BROWSERS = [
  ["edge", /Edg/],
  ["opera", /OPR/],
  ["samsung", /SamsungBrowser/],
  ["firefox", /Firefox|FxiOS/],
  ["chrome", /Chrome|CriOS/],
  ["safari", /Safari/],
  ["other", /^/],
] as const;

const SYSTEMS = [
  ["iphone", /iPhone/],
  ["ipad", /iPad/],
  ["android", /Android/],
  ["windows", /Windows/],
  ["mac", /Mac OS/],
  ["linux", /Linux/],
  ["other", /^/],
] as const;

const recognise = <K extends string>(
  list: readonly (readonly [K, RegExp])[],
  userAgent: string,
) => list.find(([, pattern]) => pattern.test(userAgent))![0];

export function DevicesTab({ devices }: { devices: Device[] }) {
  const t = useTranslations("admin.settings.devices");
  const locale = useLocale();
  const pushToast = useUi((s) => s.pushToast);
  const { submit, busy, error } = useSubmit();
  const ended = () => pushToast(t("ended"));

  return (
    <Panel title={t("t")} subtitle={t("sub")}>
      <ul className="grid gap-3">
        {devices.map((device) => (
          <li
            key={device.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 rounded-[20px] border-[3px] border-ox bg-white px-4 py-3.5"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2.5 text-[14.5px] font-extrabold text-ox">
                {t("name", {
                  browser: t(
                    `browsers.${recognise(BROWSERS, device.userAgent)}`,
                  ),
                  system: t(`systems.${recognise(SYSTEMS, device.userAgent)}`),
                })}
                {device.current && (
                  <span className="rounded-full border-2 border-ox bg-mint px-2.5 pt-1 pb-0.5 text-[10.5px] font-extrabold tracking-[0.1em]">
                    {t("current")}
                  </span>
                )}
              </p>
              <p className="mt-1 text-[12.5px] font-semibold text-body">
                {t("seen", { date: formatMoment(device.lastSeenAt, locale) })}
                {" · "}
                <bdi dir="ltr">{device.ip}</bdi>
              </p>
            </div>
            {!device.current && (
              <button
                type="button"
                disabled={busy}
                onClick={() => submit(() => endDevice(device.id), ended)}
                className="btn btn-sm bg-cream2 text-ox hover:bg-red hover:text-white disabled:opacity-60"
              >
                <LogoutIcon className="size-4 rtl:-scale-x-100" />
                {t("end")}
              </button>
            )}
          </li>
        ))}
      </ul>

      {error && (
        <div className="mt-4">
          <FormAlert message={error} />
        </div>
      )}

      {devices.length > 1 && (
        <button
          type="button"
          disabled={busy}
          onClick={() => submit(endOtherDevices, ended)}
          className="btn btn-sm mt-5 bg-red text-white sh-4 hover:bg-ox disabled:opacity-60"
        >
          {t("endOthers")}
        </button>
      )}
    </Panel>
  );
}
