"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  FormProvider,
  get,
  set,
  useForm,
  useFormState,
  useWatch,
  type FieldErrors,
  type FieldValues,
  type Resolver,
} from "react-hook-form";
import { Link } from "@/i18n/navigation";
import { savePageSettings } from "@/lib/actions/page-settings";
import { useLeaveGuard } from "@/lib/hooks/use-leave-guard";
import { useSubmit } from "@/lib/hooks/use-submit";
import {
  RECORDS,
  recordKey,
  TABS,
  type PageSettings,
  type SectionDef,
  type SettingsRecord,
  type TabDef,
  type TabKey,
} from "@/lib/page-settings";
import { recordSchema } from "@/lib/schemas/page-settings";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber } from "@/lib/utils";
import { FormAlert } from "@/components/ui/field";
import { CheckIcon, EyeIcon } from "@/components/ui/icons";
import { useUploads } from "@/components/admin/catalogue/use-uploads";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { useCan } from "@/components/admin/current-user";
import { SubmitButton } from "@/components/admin/submit-button";
import { panelId, TabRail, tabId } from "@/components/admin/tab-rail";
import { PageHead, ViewOnlyPill } from "@/components/admin/ui";
import { AccessContext } from "./access";
import { EditorContext } from "./editor";
import {
  basePath,
  cardId,
  changedCards,
  changedRecords,
  firstError,
  toForm,
} from "./form-state";
import { SectionCard } from "./section-card";

/** Each tab starts with its first card open and the rest folded. */
const FIRST_OPEN = TABS.map(({ key, sections }) => cardId(key, sections[0]));

/** Something to bring into view: a card, or one input inside it. */
interface Target {
  card: string;
  field?: string;
}

/**
 * Customization — what every page of the website says, one tab each, and what
 * they all share under "General".
 *
 * One form for all of it. A save sends only the records that were changed, and
 * the server decides what the person may do with them; here `edit`, `write`
 * and `delete` only decide what is drawn.
 */
export function CustomizationView({
  settings,
  initialTab,
  siteHost,
}: {
  settings: PageSettings;
  initialTab: TabKey;
  siteHost: string;
}) {
  const t = useTranslations("admin.cust");
  const tc = useTranslations("admin.c");
  const tv = useTranslations("admin.validation");
  const locale = useLocale();
  const pushToast = useUi((s) => s.pushToast);
  const can = useCan();
  const access = {
    write: can("customization", "write"),
    edit: can("customization", "edit"),
    delete: can("customization", "delete"),
  };
  const viewOnly = !access.write && !access.edit && !access.delete;

  /* ── The form ──────────────────────────────────────────────────────────── */

  const [start] = useState(() => toForm(settings, locale));
  // What the database holds, as the form would hold it.
  const saved = useRef<FieldValues>(start);
  const [round, setRound] = useState(0);

  const schemas = useMemo(() => {
    const say = (key: string, values?: { max: number }) =>
      tv(key, values && { max: formatNumber(values.max, locale) });
    return Object.fromEntries(
      RECORDS.map((record) => [record.path, recordSchema(record, say)]),
    );
  }, [tv, locale]);

  // Only what is about to be saved has to be right.
  const resolver: Resolver<FieldValues> = (values) => {
    const errors: FieldErrors = {};
    for (const path of changedRecords(values, saved.current)) {
      const { error } = schemas[path].safeParse(get(values, path));
      for (const { path: at, message } of error?.issues ?? []) {
        const name = [path, ...at].join(".");
        if (!get(errors, name)) set(errors, name, { type: "custom", message });
      }
    }
    return Object.keys(errors).length > 0
      ? { values: {}, errors }
      : { values, errors: {} };
  };

  const form = useForm<FieldValues>({
    defaultValues: start,
    resolver,
    // Not while leaving a field: the message would push the save button away
    // from under the click that was meant for it.
    mode: "onSubmit",
    // The input may be in a folded card, on another tab.
    shouldFocusError: false,
  });
  const changed = useWatch({
    control: form.control,
    compute: (values: FieldValues) => changedCards(values, saved.current),
  });
  const { errors } = useFormState({ control: form.control });
  const dirty = changed.length > 0;

  const { upload, sending, problem, problemAt } = useUploads(
    (photo, target) =>
      target &&
      form.setValue(target, photo, { shouldDirty: true, shouldValidate: true }),
  );

  const startOver = (values: FieldValues) => {
    saved.current = values;
    form.reset(values);
    setRound((n) => n + 1);
  };

  /* ── Getting around ────────────────────────────────────────────────────── */

  const [tab, setTab] = useState(initialTab);
  const [open, setOpen] = useState(FIRST_OPEN);
  const [target, setTarget] = useState<Target>();

  // Sections appear once the seed has made them.
  const sectionsOf = ({ key, sections }: TabDef) =>
    sections.filter((section) => settings[key][recordKey(section)]);
  const current = TABS.find(({ key }) => key === tab) ?? TABS[0];
  const sections = sectionsOf(current);
  const ids = sections.map((section) => cardId(tab, section));
  const allOpen = ids.every((id) => open.includes(id));

  const selectTab = (next: TabKey) => {
    setTab(next);
    // Keeps the tab across a refresh without asking the server for anything.
    window.history.replaceState(null, "", `?page=${next}`);
  };

  const goTo = (next: TabKey, section: SectionDef, field?: string) => {
    const card = cardId(next, section);
    if (next !== tab) selectTab(next);
    setOpen((all) => (all.includes(card) ? all : [...all, card]));
    setTarget({ card, field });
  };

  // By now the tab, the card and the row it may be in have been drawn.
  useEffect(() => {
    if (!target) return;
    const field =
      target.field &&
      document.querySelector(`[data-field="${CSS.escape(target.field)}"]`);
    if (field) {
      field.scrollIntoView({ block: "center" });
      field
        .querySelector<HTMLElement>("input, textarea, select")
        ?.focus({ preventScroll: true });
    } else {
      document.getElementById(target.card)?.scrollIntoView();
    }
  }, [target]);

  const wrongIn = (key: TabKey, section: SectionDef) =>
    firstError(errors, basePath(key, section), section.fields);

  /* ── Saving ────────────────────────────────────────────────────────────── */

  // A refusal that is about one card: somebody else was there first, or the
  // person may not do this.
  const [refused, setRefused] = useState<{ card: string; message: string }>();
  const { submit, busy, error } = useSubmit((path, message) => {
    for (const { key, sections: cards } of TABS) {
      const card = cards.find(
        (section) =>
          basePath(key, section) === path &&
          changed.includes(cardId(key, section)),
      );
      if (!card) continue;
      setRefused({
        card: `${t(`pages.${key}`)} · ${t(`sections.${card.key}`)}`,
        message,
      });
      goTo(key, card);
    }
  });

  const sendingPhotos = sending.length > 0;
  const save = () => {
    if (!dirty || sendingPhotos) return;
    setRefused(undefined);
    const values = form.getValues();
    const changes = Object.fromEntries(
      changedRecords(values, saved.current).map((path) => [
        path,
        get(values, path) as SettingsRecord,
      ]),
    );
    submit(
      () => savePageSettings(changes),
      ({ settings: fresh }) => {
        startOver(toForm(fresh, locale));
        pushToast(t("saved"));
      },
    );
  };
  /** Goes to the first mistake: on this tab, or else on the others in order. */
  const showMistake = (wrong: FieldErrors) => {
    for (const { key, sections: cards } of [current, ...TABS]) {
      for (const section of cards) {
        const field = firstError(wrong, basePath(key, section), section.fields);
        if (field) return goTo(key, section, field);
      }
    }
  };

  const [discarding, setDiscarding] = useState(false);
  const guard = useLeaveGuard(dirty || sendingPhotos);

  const saveButton = (
    <SubmitButton
      busy={busy || sendingPhotos}
      busyLabel={sendingPhotos ? t("sendingPhotos") : tc("saving")}
      disabled={!dirty && !sendingPhotos}
    >
      <CheckIcon className="size-4" />
      {tc("saveChanges")}
    </SubmitButton>
  );

  const changedTabs = TABS.filter(({ key, sections: cards }) =>
    cards.some((section) => changed.includes(cardId(key, section))),
  );
  const hasErrors = changedTabs.some(({ key, sections: cards }) =>
    cards.some((section) => wrongIn(key, section)),
  );

  return (
    <AccessContext value={access}>
      <EditorContext
        value={{ upload, sending, problem, problemAt, round, siteHost }}
      >
        <FormProvider {...form}>
          <form
            noValidate
            onSubmit={(event) => form.handleSubmit(save, showMistake)(event)}
            className="grid grid-cols-1 gap-[clamp(14px,1.8vw,20px)]"
          >
            <PageHead
              title={t("title")}
              subtitle={t("sub")}
              actions={
                <>
                  <Link
                    href={current.path}
                    target="_blank"
                    className="btn btn-sm bg-cream2 text-ox sh-4 hover:bg-cream"
                  >
                    <EyeIcon className="size-4" />
                    {t("view")}
                  </Link>
                  {viewOnly ? (
                    <ViewOnlyPill label={tc("viewOnly")} />
                  ) : (
                    saveButton
                  )}
                </>
              }
            />

            <TabRail
              tabs={TABS.map(({ key, sections: cards }) => {
                const urgent = cards.some((section) => wrongIn(key, section));
                return {
                  key,
                  label: t(`pages.${key}`),
                  mark: urgent
                    ? { label: t("needsFixing"), urgent }
                    : changedTabs.some((page) => page.key === key)
                      ? { label: t("edited") }
                      : undefined,
                };
              })}
              active={tab}
              label={t("title")}
              onSelect={selectTab}
            />

            <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)}>
              {/* Nothing may be typed between sending the form and starting
                  over with what the server made of it. */}
              <fieldset
                disabled={busy}
                className={cn(
                  "grid min-w-0 grid-cols-1 gap-[clamp(14px,1.8vw,20px)] transition-opacity",
                  busy && "opacity-60",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-[620px] text-[13px] leading-normal font-bold text-body">
                    {tab === "general" ? (
                      t("generalSub")
                    ) : (
                      <PageSummary tab={tab} sections={sections} />
                    )}
                  </p>
                  {sections.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpen((all) => [
                          ...all.filter((id) => !ids.includes(id)),
                          ...(allOpen ? [] : ids),
                        ])
                      }
                      className="chip bg-cream2 text-ox hover:bg-yolk"
                    >
                      {t(allOpen ? "collapseAll" : "expandAll")}
                    </button>
                  )}
                </div>

                {sections.map((section, i) => {
                  const id = cardId(tab, section);
                  return (
                    <SectionCard
                      key={id}
                      tab={current}
                      section={section}
                      index={i}
                      state={
                        wrongIn(tab, section)
                          ? "wrong"
                          : changed.includes(id)
                            ? "edited"
                            : undefined
                      }
                      open={open.includes(id)}
                      onToggle={() =>
                        setOpen((all) =>
                          all.includes(id)
                            ? all.filter((other) => other !== id)
                            : [...all, id],
                        )
                      }
                      onOpenSource={({ page, key }) => {
                        const source = TABS.find((other) => other.key === page);
                        const card = source?.sections.find(
                          (other) => other.key === key,
                        );
                        if (card) goTo(page, card);
                      }}
                    />
                  );
                })}
              </fieldset>
            </div>

            {(dirty || sendingPhotos) && (
              <div className="sticky bottom-4 z-30 grid animate-[pop_0.25s_ease_both] gap-3 rounded-[22px] border-4 border-ox bg-ox px-5 py-3.5 text-cream">
                <FormAlert
                  message={
                    refused ? `${refused.card} — ${refused.message}` : error
                  }
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span role="status" className="text-[13px] font-extrabold">
                    {hasErrors
                      ? t("fixFirst")
                      : `${t("unsaved")} ${changedTabs
                          .map(({ key }) => t(`pages.${key}`))
                          .join(" · ")}`}
                  </span>
                  <div className="flex gap-2.5 max-dt:w-full max-dt:[&>.btn]:flex-auto max-dt:[&>.btn]:px-3">
                    <button
                      type="button"
                      disabled={busy || sendingPhotos}
                      onClick={() => setDiscarding(true)}
                      className="btn btn-sm bg-cream2 text-ox enabled:hover:bg-yolk disabled:opacity-60"
                    >
                      {t("discard")}
                    </button>
                    {saveButton}
                  </div>
                </div>
              </div>
            )}
          </form>

          {discarding && (
            <ConfirmDialog
              title={t("discardQ")}
              body={t("discardBody")}
              action={t("discard")}
              busy={false}
              onClose={() => setDiscarding(false)}
              onConfirm={() => {
                setDiscarding(false);
                setRefused(undefined);
                startOver(saved.current);
              }}
            />
          )}
          {guard.wanted && (
            <ConfirmDialog
              title={t("leaveQ")}
              body={t("leaveBody")}
              action={t("leave")}
              busy={false}
              onClose={guard.stay}
              onConfirm={guard.leave}
            />
          )}
        </FormProvider>
      </EditorContext>
    </AccessContext>
  );
}

/** "9 sections · 2 hidden". What search engines see is not one of them. */
function PageSummary({
  tab,
  sections,
}: {
  tab: TabKey;
  sections: SectionDef[];
}) {
  const t = useTranslations("admin.cust");
  const locale = useLocale();
  const shown = useWatch({
    name: sections
      .filter(({ key }) => key !== "seo")
      .map((section) => `${basePath(tab, section)}.visible`),
  }) as boolean[];
  const hidden = shown.filter((visible) => !visible).length;
  const n = (value: number) => ({
    count: value,
    n: formatNumber(value, locale),
  });

  return (
    <>
      {t("sectionCount", n(shown.length))}
      {" · "}
      {hidden ? t("hiddenCount", n(hidden)) : t("allShown")}
    </>
  );
}
