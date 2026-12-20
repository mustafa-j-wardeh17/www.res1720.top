"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { deleteUser, setUserActive } from "@/lib/actions/users";
import { ACTIONS, RESOURCES } from "@/lib/auth/permissions";
import type { StaffRow } from "@/lib/data/users";
import { useSubmit } from "@/lib/hooks/use-submit";
import { useUi } from "@/lib/store/ui";
import { cn, formatMoment, formatNumber, personInitials } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { PlusIcon, SearchIcon } from "@/components/ui/icons";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import {
  EmptyState,
  PageHead,
  RowActions,
  StatusPill,
} from "@/components/admin/ui";

const FILTERS = ["all", "active", "suspended"] as const;
type Filter = (typeof FILTERS)[number];

const matches = (person: StaffRow, filter: Filter) =>
  filter === "all" || person.active === (filter === "active");

/** Everyone with an account. No pagination: a shop's staff fits on one page. */
export function StaffTable({ staff }: { staff: StaffRow[] }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const pushToast = useUi((s) => s.pushToast);
  const toggling = useSubmit();
  const removal = useSubmit();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [removing, setRemoving] = useState<StaffRow | null>(null);

  const needle = query.trim().toLowerCase();
  const shown = staff.filter(
    (person) =>
      matches(person, filter) &&
      `${person.name.en} ${person.name.ar} ${person.username}`
        .toLowerCase()
        .includes(needle),
  );

  const toggle = (person: StaffRow) =>
    toggling.submit(
      () => setUserActive(person.id, !person.active),
      () =>
        pushToast(t(person.active ? "users.nowSuspended" : "users.nowActive")),
    );

  return (
    <div className="grid gap-[clamp(14px,1.8vw,20px)]">
      <PageHead
        title={t("users.t")}
        subtitle={t("users.sub")}
        actions={
          <Link
            href="/dashboard/create-user"
            className="btn btn-sm bg-red text-white sh-5 btn-lift"
          >
            <PlusIcon />
            {t("users.newBtn")}
          </Link>
        }
      />

      {/* ── Filter bar ──────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-3 rounded-[22px] border-4 border-ox bg-cream2 p-3 sh-5">
        <div className="flex min-w-0 flex-[1_1_240px] items-center gap-2.5 rounded-full border-[3px] border-ox bg-white px-4 py-[9px]">
          <SearchIcon className="size-[17px] flex-none text-ox" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("users.searchPh")}
            aria-label={t("users.searchPh")}
            className="min-w-0 flex-1 border-0 bg-transparent pt-1 pb-0.5 text-[13.5px] font-semibold outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-[7px]">
          {FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={cn(
                "chip",
                filter === key ? "bg-ox text-cream" : "bg-cream2 text-ox",
              )}
            >
              {key === "all" ? t("c.all") : t(`users.${key}`)}{" "}
              <span className="opacity-60">
                {formatNumber(
                  staff.filter((person) => matches(person, key)).length,
                  locale,
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      <FormAlert message={toggling.error} />

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <div className="adm-panel sh-7">
        <div className="overflow-x-auto">
          <div className="min-w-[940px]">
            <div className="adm-head cols-staff">
              <span>{t("users.cName")}</span>
              <span>{t("users.cAccess")}</span>
              <span>{t("users.cTwo")}</span>
              <span>{t("users.cLast")}</span>
              <span>{t("c.status")}</span>
              <span className="text-end">{t("c.actions")}</span>
            </div>

            {shown.map((person) => {
              const isOwner = person.role === "owner";
              return (
                <div key={person.id} className="adm-row cols-staff">
                  <Person person={person} name={person.name[lang]} />
                  <AccessSummary person={person} />

                  <span
                    className={cn(
                      "text-[12.5px] font-extrabold",
                      person.twoFactor ? "text-ox" : "text-mut",
                    )}
                  >
                    {t(person.twoFactor ? "users.on" : "users.off")}
                  </span>

                  <span className="text-[12.5px] font-bold text-body">
                    {person.lastLoginAt
                      ? formatMoment(person.lastLoginAt, locale)
                      : t("users.never")}
                  </span>

                  <span className="justify-self-start">
                    <StatusPill
                      live={person.active}
                      label={t(
                        person.active ? "users.active" : "users.suspended",
                      )}
                    />
                  </span>

                  <RowActions
                    labels={{
                      toggle: t(
                        person.active ? "users.suspend" : "users.activate",
                      ),
                      edit: t("c.edit"),
                      delete: t("c.delete"),
                    }}
                    // The owner looks after their own account in settings.
                    editHref={
                      isOwner
                        ? "/dashboard/settings"
                        : `/dashboard/users/${person.id}/edit`
                    }
                    onToggle={isOwner ? undefined : () => toggle(person)}
                    onDelete={isOwner ? undefined : () => setRemoving(person)}
                  />
                </div>
              );
            })}

            {shown.length === 0 && (
              <EmptyState
                title={t("c.none")}
                actionLabel={t("c.clearFilters")}
                onAction={() => {
                  setQuery("");
                  setFilter("all");
                }}
              />
            )}
          </div>
        </div>
      </div>

      {removing && (
        <ConfirmDialog
          title={t("users.delQ", { name: removing.name[lang] })}
          body={t("users.dangerSub")}
          action={t("users.delBtn")}
          busy={removal.busy}
          error={removal.error}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            removal.submit(
              () => deleteUser(removing.id),
              () => {
                setRemoving(null);
                pushToast(t("users.deleted"));
              },
            )
          }
        />
      )}
    </div>
  );
}

function Person({ person, name }: { person: StaffRow; name: string }) {
  const t = useTranslations("admin.users");
  const locale = useLocale();
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden
        className={cn(
          "grid size-[42px] flex-none place-items-center rounded-full border-[3px] border-ox text-[14px] font-extrabold",
          person.role === "owner" ? "bg-yolk text-ox" : "bg-red text-white",
          !person.active && "bg-cream text-mut",
        )}
      >
        {personInitials(name, locale)}
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span className="truncate text-[14.5px] font-extrabold text-ox">
          {name}
        </span>
        <span className="truncate text-[12px] font-bold text-mut">
          {t(`roles.${person.role}`)} · <bdi dir="ltr">{person.username}</bdi>
        </span>
        <span className="truncate text-[11.5px] font-extrabold text-red">
          {person.branches.all
            ? t("branchesEvery")
            : person.branches.names.length === 0
              ? t("branchesNoneShort")
              : person.branches.names
                  .map((branch) => (locale === "ar" ? branch.ar : branch.en))
                  .join(locale === "ar" ? "، " : ", ")}
        </span>
      </span>
    </span>
  );
}

/** "Products: full", "Orders: Read" — one chip per part they can open. */
function AccessSummary({ person }: { person: StaffRow }) {
  const t = useTranslations("admin.users");
  const locale = useLocale();

  if (person.role === "owner") {
    return <Chip className="bg-yolk">{t("everything")}</Chip>;
  }

  const open = RESOURCES.filter((key) => person.permissions[key].read);
  if (open.length === 0) {
    return (
      <span className="text-[12.5px] font-bold text-mut">{t("nothing")}</span>
    );
  }

  return (
    <span className="flex flex-wrap gap-1.5">
      {open.map((key) => {
        const granted = ACTIONS.filter(
          (action) => person.permissions[key][action],
        );
        const full = granted.length === ACTIONS.length;
        return (
          <Chip key={key} className={full ? "bg-mint" : "bg-white"}>
            {t(full ? "full" : "some", {
              resource: t(`resources.${key}`),
              actions: granted
                .map((action) => t(`actions.${action}`))
                .join(locale === "ar" ? "، " : ", "),
            })}
          </Chip>
        );
      })}
    </span>
  );
}

function Chip({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "justify-self-start rounded-full border-2 border-ox px-2.5 pt-1 pb-0.5 text-[11px] font-extrabold text-ox",
        className,
      )}
    >
      {children}
    </span>
  );
}
