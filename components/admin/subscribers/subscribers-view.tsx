"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  deleteSubscriber,
  sendAnnouncement,
  setSubscriberActive,
} from "@/lib/actions/subscribers";
import type { SubscriberFilters, SubscribersPage } from "@/lib/data/subscribers";
import { announcementSchema, type AnnouncementValues } from "@/lib/schemas/mailing";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber } from "@/lib/utils";
import { ChevronIcon } from "@/components/ui/icons";
import { FormAlert } from "@/components/ui/field";
import { EmptyState, PageHead, Pagination, StatusPill } from "@/components/admin/ui";
import { SearchBox } from "@/components/admin/catalogue/table-parts";
import { CopyInput, Pair } from "@/components/admin/catalogue/form-parts";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";

const STATUSES = ["all", "active", "unsubscribed"] as const;

const EMPTY: AnnouncementValues = {
  subjectEn: "",
  subjectAr: "",
  bodyEn: "",
  bodyAr: "",
  linkHref: "/menu",
  linkLabelEn: "",
  linkLabelAr: "",
};

function when(iso: string, locale: string) {
  return new Date(iso).toLocaleString(locale === "ar" ? "ar-PS" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Hebron",
  });
}

/**
 * The mailing list: how many people are on it, an email to all of them, what
 * was sent before, and the list itself.
 */
export function SubscribersView({
  filters,
  data,
  mailReady,
  can,
}: {
  filters: SubscriberFilters;
  data: SubscribersPage;
  mailReady: boolean;
  can: { write: boolean; edit: boolean; remove: boolean };
}) {
  const t = useTranslations("admin.subs");
  const tc = useTranslations("admin.c");
  const te = useTranslations("admin.errors");
  const tv = useTranslations("admin.validation");
  const locale = useLocale();
  const router = useRouter();
  const pushToast = useUi((s) => s.pushToast);

  const [query, setQuery] = useState(filters.q);
  const [loading, startLoading] = useTransition();
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = (patch: Partial<SubscriberFilters>) => {
    clearTimeout(typing.current);
    const next = { ...filters, q: query.trim(), page: 1, ...patch };
    startLoading(() =>
      router.replace(
        {
          pathname: "/dashboard/subscribers",
          query: {
            ...(next.q && { q: next.q }),
            ...(next.status !== "all" && { status: next.status }),
            ...(next.page > 1 && { page: next.page }),
          },
        },
        { scroll: false },
      ),
    );
  };

  /* ── Compose ──────────────────────────────────────────────────────────── */

  const schema = useMemo(() => announcementSchema(tv), [tv]);
  const form = useForm<AnnouncementValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: EMPTY,
  });
  const [confirming, setConfirming] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const [sending, startSending] = useTransition();
  const errors = form.formState.errors;

  const send = () =>
    startSending(async () => {
      setSendError(undefined);
      const result = await sendAnnouncement(form.getValues());
      if (result.error) {
        setSendError(te(result.error === "noMail" ? "noMail" : result.error));
        return;
      }
      setConfirming(false);
      form.reset(EMPTY);
      pushToast(t("sentToast"));
      router.refresh();
    });

  /* ── Rows ─────────────────────────────────────────────────────────────── */

  const [removing, setRemoving] = useState<{ id: number; email: string } | null>(null);
  const [rowBusy, startRow] = useTransition();
  const [rowError, setRowError] = useState<string>();

  const toggle = (id: number, active: boolean) =>
    startRow(async () => {
      const result = await setSubscriberActive(id, active);
      if (result.error) pushToast(te(result.error));
      else router.refresh();
    });

  const remove = () =>
    startRow(async () => {
      if (!removing) return;
      const result = await deleteSubscriber(removing.id);
      if (result.error) {
        setRowError(te(result.error));
        return;
      }
      setRemoving(null);
      router.refresh();
    });

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead title={t("t")} subtitle={t("sub")} />

      {!mailReady && <FormAlert message={t("noMail")} />}

      {/* ── Numbers ──────────────────────────────────────────────────────── */}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
        {[
          [t("statActive"), data.stats.active],
          [t("statWeek"), data.stats.lastWeek],
          [t("statLeft"), data.stats.unsubscribed],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[22px] border-4 border-ox bg-cream2 p-4 sh-5">
            <p className="text-[11px] font-extrabold tracking-[0.16em] text-mut">{label}</p>
            <p className="display mt-1 text-[40px] leading-none text-ox">
              {formatNumber(Number(value), locale)}
            </p>
          </div>
        ))}
      </div>

      {/* ── Compose ──────────────────────────────────────────────────────── */}
      {can.write && (
        <form
          noValidate
          onSubmit={form.handleSubmit(() => {
            setSendError(undefined);
            setConfirming(true);
          })}
          className="adm-panel grid gap-3.5 p-[clamp(16px,2.4vw,26px)] sh-7"
        >
          <div>
            <h2 className="display text-[30px] leading-none text-ox">{t("composeT")}</h2>
            <p className="mt-1.5 text-[13.5px] font-semibold text-body">
              {t("composeSub", { count: formatNumber(data.stats.active, locale) })}
            </p>
          </div>
          <Pair>
            <CopyInput lang="en" label={t("subject")} maxLength={160} error={errors.subjectEn?.message} registration={form.register("subjectEn")} />
            <CopyInput lang="ar" label={t("subject")} maxLength={160} error={errors.subjectAr?.message} registration={form.register("subjectAr")} />
          </Pair>
          <Pair>
            <CopyInput lang="en" long label={t("body")} maxLength={5000} error={errors.bodyEn?.message} registration={form.register("bodyEn")} />
            <CopyInput lang="ar" long label={t("body")} maxLength={5000} error={errors.bodyAr?.message} registration={form.register("bodyAr")} />
          </Pair>
          <Pair>
            <label className="grid gap-[7px]">
              <span className="field-label">{t("link")}</span>
              <input
                {...form.register("linkHref")}
                dir="ltr"
                maxLength={500}
                placeholder="/menu"
                className="field field-admin"
              />
              {errors.linkHref?.message && (
                <span role="alert" className="text-[12.5px] font-bold text-red">{errors.linkHref.message}</span>
              )}
            </label>
            <span />
          </Pair>
          <Pair>
            <CopyInput lang="en" label={t("linkLabel")} maxLength={60} error={errors.linkLabelEn?.message} registration={form.register("linkLabelEn")} />
            <CopyInput lang="ar" label={t("linkLabel")} maxLength={60} error={errors.linkLabelAr?.message} registration={form.register("linkLabelAr")} />
          </Pair>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!mailReady || data.stats.active === 0}
              className="btn rounded-full border-[3px] border-ox bg-red px-[22px] pt-3 pb-[9px] text-[12.5px] tracking-[0.14em] text-white sh-4 disabled:opacity-50"
            >
              {t("send")}
            </button>
            <span className="text-[12px] font-bold text-mut">{t("sendNote")}</span>
          </div>
        </form>
      )}

      {/* ── History ──────────────────────────────────────────────────────── */}
      <div className="adm-panel sh-7">
        <h2 className="display px-5 pt-5 text-[26px] leading-none text-ox">{t("historyT")}</h2>
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="adm-head cols-camp">
              <span>{t("hSubject")}</span>
              <span>{t("hKind")}</span>
              <span>{t("hProgress")}</span>
              <span>{t("hStatus")}</span>
              <span>{t("hDate")}</span>
            </div>
            {data.campaigns.map((c) => (
              <div key={c.id} className="adm-row cols-camp">
                <span className="truncate text-[14px] font-extrabold text-ox">
                  {locale === "ar" ? c.subjectAr : c.subjectEn}
                </span>
                <span className="text-[12px] font-extrabold tracking-[0.08em] text-body">{t(`kinds.${c.kind}`)}</span>
                <span className="text-[13px] font-bold text-body">
                  {formatNumber(c.sent, locale)} / {formatNumber(c.recipients, locale)}
                  {c.failed > 0 && <span className="text-red"> · {t("failedN", { n: formatNumber(c.failed, locale) })}</span>}
                </span>
                <span>
                  <StatusPill live={c.status === "done"} label={t(`statuses.${c.status}`)} />
                </span>
                <span className="text-[12.5px] font-bold text-body">{when(c.createdAt, locale)}</span>
              </div>
            ))}
            {data.campaigns.length === 0 && (
              <p className="px-5 py-10 text-center text-[14px] font-semibold text-body">{t("historyEmpty")}</p>
            )}
          </div>
        </div>
      </div>

      {/* ── List ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 rounded-[22px] border-4 border-ox bg-cream2 p-3 sh-5">
        <SearchBox
          value={query}
          label={t("searchPh")}
          onChange={(text) => {
            setQuery(text);
            clearTimeout(typing.current);
            typing.current = setTimeout(() => show({ q: text.trim() }), 300);
          }}
        />
        <span className="relative flex-[0_1_220px]">
          <select
            value={filters.status}
            onChange={(e) => show({ status: e.target.value as SubscriberFilters["status"] })}
            aria-label={t("filter")}
            className="field-select w-full rounded-full border-[3px] border-ox bg-yolk ps-4 pe-10 pt-[11px] pb-2 text-[11.5px] font-extrabold tracking-[0.1em] text-ox"
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`filters.${status}`)}
              </option>
            ))}
          </select>
          <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3 text-ox" />
        </span>
        <span aria-live="polite" className="text-[11px] font-extrabold tracking-[0.16em] text-mut">
          {formatNumber(data.total, locale)} {tc("results")}
        </span>
      </div>

      <div className="adm-panel sh-7">
        <div aria-busy={loading || rowBusy} className={cn("overflow-x-auto transition-opacity", (loading || rowBusy) && "opacity-50")}>
          <div className="min-w-[720px]">
            <div className="adm-head cols-subs">
              <span>{t("cEmail")}</span>
              <span>{t("cLang")}</span>
              <span>{t("cStatus")}</span>
              <span>{t("cJoined")}</span>
              <span />
            </div>
            {data.rows.map((row) => (
              <div key={row.id} className="adm-row cols-subs">
                <span dir="ltr" className="truncate justify-self-start text-[14px] font-extrabold text-ox">{row.email}</span>
                <span className="text-[13px] font-bold text-body">{row.locale === "ar" ? "العربية" : "English"}</span>
                <span>
                  <StatusPill live={row.status === "active"} label={t(`filters.${row.status}`)} />
                </span>
                <span className="text-[12.5px] font-bold text-body">{when(row.createdAt, locale)}</span>
                <span className="flex justify-end gap-2">
                  {can.edit && (
                    <button
                      type="button"
                      onClick={() => toggle(row.id, row.status !== "active")}
                      className="rounded-full border-[2.5px] border-ox px-3 pt-[6px] pb-1 text-[11px] font-extrabold tracking-[0.1em] text-ox hover:bg-yolk"
                    >
                      {row.status === "active" ? t("pause") : t("resume")}
                    </button>
                  )}
                  {can.remove && (
                    <button
                      type="button"
                      onClick={() => {
                        setRowError(undefined);
                        setRemoving({ id: row.id, email: row.email });
                      }}
                      className="rounded-full border-[2.5px] border-red px-3 pt-[6px] pb-1 text-[11px] font-extrabold tracking-[0.1em] text-red hover:bg-red hover:text-white"
                    >
                      {t("remove")}
                    </button>
                  )}
                </span>
              </div>
            ))}
            {data.rows.length === 0 &&
              (filters.q || filters.status !== "all" ? (
                <EmptyState
                  title={tc("noMatch")}
                  actionLabel={tc("clearFilters")}
                  onAction={() => {
                    setQuery("");
                    show({ q: "", status: "all" });
                  }}
                />
              ) : (
                <p className="px-5 py-[52px] text-center">
                  <span className="display block text-[30px] leading-none text-ox">{t("emptyT")}</span>
                  <span className="mx-auto mt-3 block max-w-[460px] text-[14px] font-semibold text-body">{t("emptySub")}</span>
                </p>
              ))}
          </div>
        </div>
        {data.pages > 1 && (
          <Pagination
            label={`${tc("page")} ${formatNumber(filters.page, locale)} ${tc("of")} ${formatNumber(data.pages, locale)}`}
            canPrev={filters.page > 1}
            canNext={filters.page < data.pages}
            onPrev={() => show({ page: filters.page - 1 })}
            onNext={() => show({ page: filters.page + 1 })}
            prevLabel={tc("prev")}
            nextLabel={tc("next")}
          />
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title={t("confirmT")}
          body={t("confirmBody", { count: formatNumber(data.stats.active, locale) })}
          action={t("confirmAction")}
          busy={sending}
          error={sendError}
          onConfirm={send}
          onClose={() => setConfirming(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t("removeT")}
          body={t("removeBody", { email: removing.email })}
          action={t("remove")}
          busy={rowBusy}
          error={rowError}
          onConfirm={remove}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
