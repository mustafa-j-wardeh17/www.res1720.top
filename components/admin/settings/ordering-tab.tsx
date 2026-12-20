"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  clearLahzaKeys,
  saveLahzaKeys,
  saveOrdering,
  testLahza,
} from "@/lib/actions/order-settings";
import type { OrderSettingsView } from "@/lib/data/order-settings";
import { useSubmit } from "@/lib/hooks/use-submit";
import { useUi } from "@/lib/store/ui";
import { cn } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import { Switch } from "@/components/admin/switch";
import { Panel } from "./panel";

export function OrderingTab({
  settings,
  webhookUrl,
}: {
  settings: OrderSettingsView;
  /** Where Lahza should send its webhooks. */
  webhookUrl: string;
}) {
  const t = useTranslations("admin.settings.ordering");
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);

  // ── Switches ────────────────────────────────────────────────────────────
  const [flags, setFlags] = useState({
    ordersOpen: settings.ordersOpen,
    pickupEnabled: settings.pickupEnabled,
    cashEnabled: settings.cashEnabled,
    cardEnabled: settings.cardEnabled,
  });
  const saving = useSubmit();
  const flip = (key: keyof typeof flags) => (on: boolean) => {
    const next = { ...flags, [key]: on };
    const before = flags;
    setFlags(next);
    saving.submit(
      async () => {
        const result = await saveOrdering(next);
        if (result.error) setFlags(before);
        return result;
      },
      () => {
        pushToast(t("saved"));
        router.refresh();
      },
    );
  };
  const hasKey = settings.lahza.secretHint !== null;

  // ── Keys ────────────────────────────────────────────────────────────────
  const [publicKey, setPublicKey] = useState(
    settings.lahza.publicSource === "settings" ? (settings.lahza.publicKey ?? "") : "",
  );
  const [secretKey, setSecretKey] = useState("");
  const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
  const keys = useSubmit((field, message) => setFieldError({ field, message }));
  const test = useSubmit();
  const clearing = useSubmit();
  const [tested, setTested] = useState<string | null>(null);

  const mode = settings.lahza.mode;

  return (
    <>
      <Panel title={t("ordersT")} subtitle={t("ordersSub")}>
        <div className="grid gap-2.5">
          <Switch
            checked={flags.ordersOpen}
            onChange={flip("ordersOpen")}
            label={t("open")}
            description={flags.ordersOpen ? t("openOn") : t("openOff")}
            disabled={saving.busy}
          />
          <Switch
            checked={flags.pickupEnabled}
            onChange={flip("pickupEnabled")}
            label={t("pickup")}
            description={t("pickupSub")}
            disabled={saving.busy}
          />
        </div>
      </Panel>

      <Panel title={t("payT")} subtitle={t("paySub")}>
        <div className="grid gap-2.5">
          <Switch
            checked={flags.cashEnabled}
            onChange={flip("cashEnabled")}
            label={t("cash")}
            description={t("cashSub")}
            disabled={saving.busy}
          />
          <Switch
            checked={flags.cardEnabled}
            onChange={flip("cardEnabled")}
            label={t("card")}
            description={hasKey ? t("cardSub") : t("cardNoKey")}
            disabled={saving.busy || (!hasKey && !flags.cardEnabled)}
          />
          <FormAlert message={saving.error} />
        </div>
      </Panel>

      <Panel
        title={t("lahzaT")}
        subtitle={t("lahzaSub")}
        aside={
          <span
            className={cn(
              "status-pill",
              !hasKey ? "bg-cream text-mut" : mode === "live" ? "bg-mint text-ox" : "bg-yolk text-ox",
            )}
          >
            <span aria-hidden className={cn("size-[7px] rounded-full", !hasKey ? "bg-sand" : mode === "live" ? "bg-grass" : "bg-amber")} />
            {!hasKey ? t("noKey") : mode === "live" ? t("live") : t("test")}
          </span>
        }
      >
        <div className="grid gap-3.5">
          {hasKey && (
            <p className="text-[13px] font-semibold text-body">
              {settings.lahza.source === "environment" ? t("fromEnv") : t("fromSettings")}{" "}
              <code dir="ltr" className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[12px] text-ox">
                {settings.lahza.secretHint}
              </code>
            </p>
          )}
          {mode === "test" && hasKey && (
            <p className="rounded-2xl border-[3px] border-dashed border-amber bg-white p-3 text-[12.5px] font-bold text-ox">
              {t("testWarning")}
            </p>
          )}

          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setFieldError(null);
              keys.submit(
                () => saveLahzaKeys({ publicKey, secretKey }),
                (result) => {
                  setSecretKey("");
                  pushToast(t(result.mode === "live" ? "keysSavedLive" : "keysSavedTest"));
                  router.refresh();
                },
              );
            }}
            className="grid gap-3"
          >
            <Field
              label={t("publicKey")}
              hint={t("publicHint")}
              error={fieldError?.field === "publicKey" ? fieldError.message : undefined}
            >
              {(props) => (
                <input
                  {...props}
                  value={publicKey}
                  onChange={(e) => setPublicKey(e.target.value)}
                  placeholder={settings.lahza.publicSource === "environment" ? (settings.lahza.publicKey ?? "") : "pk_test_…"}
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  className={cn(props.className, "font-mono text-[13px]")}
                />
              )}
            </Field>
            <Field
              label={t("secretKey")}
              hint={hasKey ? t("secretKeep") : t("secretHint")}
              error={fieldError?.field === "secretKey" ? fieldError.message : undefined}
            >
              {(props) => (
                <input
                  {...props}
                  type="password"
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  placeholder={settings.lahza.secretHint ?? "sk_test_…"}
                  dir="ltr"
                  autoComplete="new-password"
                  spellCheck={false}
                  className={cn(props.className, "font-mono text-[13px]")}
                />
              )}
            </Field>
            <FormAlert message={keys.error ?? test.error ?? clearing.error} />
            {tested && (
              <p role="status" className="text-[13px] font-extrabold text-grass">
                {tested}
              </p>
            )}
            <div className="flex flex-wrap gap-2.5">
              <button type="submit" disabled={keys.busy} className="btn btn-sm bg-red text-white sh-5 btn-lift disabled:opacity-70">
                {keys.busy ? t("checking") : t("saveKeys")}
              </button>
              {hasKey && (
                <button
                  type="button"
                  disabled={test.busy}
                  onClick={() => {
                    setTested(null);
                    test.submit(testLahza, (result) =>
                      setTested(t(result.mode === "live" ? "testedLive" : "testedTest")),
                    );
                  }}
                  className="btn btn-sm border-[3px] border-ox bg-white text-ox disabled:opacity-70"
                >
                  {test.busy ? t("checking") : t("testBtn")}
                </button>
              )}
              {settings.lahza.source === "settings" && (
                <button
                  type="button"
                  disabled={clearing.busy}
                  onClick={() =>
                    clearing.submit(clearLahzaKeys, () => {
                      pushToast(t("keysCleared"));
                      router.refresh();
                    })
                  }
                  className="btn btn-sm border-[3px] border-red bg-white text-red disabled:opacity-70"
                >
                  {t("clearKeys")}
                </button>
              )}
            </div>
          </form>

          <div className="grid gap-1.5 rounded-2xl bg-white p-3.5">
            <span className="field-label">{t("webhook")}</span>
            <code dir="ltr" className="font-mono text-[12.5px] break-all text-ox">
              {webhookUrl}
            </code>
            <span className="text-[12.5px] font-semibold text-body">{t("webhookHint")}</span>
          </div>
        </div>
      </Panel>
    </>
  );
}
