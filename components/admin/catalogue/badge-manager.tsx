"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { unstable_rethrow } from "next/navigation";
import {
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import {
  createBadge,
  deleteBadge,
  reorderBadges,
  updateBadge,
} from "@/lib/actions/badges";
import {
  BADGE_BLOB,
  BADGE_MENU,
  BADGE_NAME_MAX,
  BADGE_SLUG_MAX,
  BADGE_TITLE,
  BADGE_TONE,
  BADGE_TONES,
} from "@/lib/badges";
import { OWN_CONTACTS, PAGE_PATHS } from "@/lib/page-settings";
import type { BadgeChoice } from "@/lib/data/catalogue";
import { useSubmit } from "@/lib/hooks/use-submit";
import { badgeSchema, type BadgeValues } from "@/lib/schemas/catalogue";
import { useUi } from "@/lib/store/ui";
import { cn, formatNumber, slugify } from "@/lib/utils";
import { Field, FormAlert } from "@/components/ui/field";
import {
  BackIcon,
  CheckIcon,
  ChevronIcon,
  PencilIcon,
  PlusIcon,
  StarIcon,
  TagIcon,
  TrashIcon,
} from "@/components/ui/icons";
import { useCan } from "@/components/admin/current-user";
import { SubmitButton } from "@/components/admin/submit-button";
import { Switch } from "@/components/admin/switch";
import { LangTag } from "@/components/admin/ui";
import { ProductBadge } from "@/components/site/product-badge";
import { BadgeChip } from "./badge-chip";
import { CopyInput, Pair, SlugInput } from "./form-parts";

/**
 * The badge manager: a modal over the product form, where staff list, add,
 * rename, recolour, reorder and delete the shop's product badges. What they
 * may do follows their products permissions, as on the server.
 *
 * The product form owns the list, so the picker behind the dialog changes
 * with every save, and a badge made from the picker's "New badge" button goes
 * straight onto the product.
 */

export type ManagerStart = "list" | "new";

type View = { kind: "list" } | { kind: "form"; badge: BadgeChoice | null };

const PAD = "px-[clamp(18px,3.4vw,28px)]";
const BODY = cn(PAD, "min-h-0 flex-1 overflow-y-auto overscroll-contain py-5");
const FOOT = cn(
  PAD,
  "flex flex-none flex-wrap items-center justify-end gap-2.5 border-t-[3px] border-ox bg-cream py-3.5",
);

export function BadgeManager({
  start,
  badges,
  onChange,
  onPick,
  onRemoved,
  onClose,
}: {
  start: ManagerStart;
  badges: BadgeChoice[];
  onChange: Dispatch<SetStateAction<BadgeChoice[]>>;
  /** Put this badge on the product. */
  onPick: (id: number) => void;
  /** It was deleted: take it off the product if it was on. */
  onRemoved: (id: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations("admin.badges");
  const pushToast = useUi((s) => s.pushToast);
  const dialog = useRef<HTMLDialogElement>(null);
  const shortcut = start === "new";
  const [view, setView] = useState<View>(
    shortcut ? { kind: "form", badge: null } : { kind: "list" },
  );
  /** Said in the list's footer, and read out: what the last change did. */
  const [notice, setNotice] = useState("");
  /** The row that just changed, lit for a moment. */
  const [flash, setFlash] = useState<number | null>(null);

  // Before anything inside asks for focus: a closed dialog cannot give it.
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const focusSoon = useFocusSoon(dialog);

  useEffect(() => {
    if (flash === null) return;
    const timer = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(timer);
  }, [flash]);

  const close = () => dialog.current?.close();

  const openForm = (badge: BadgeChoice | null) => {
    setNotice("");
    focusSoon("[data-autofocus]");
    setView({ kind: "form", badge });
  };

  const backToList = (id?: number) => {
    focusSoon(
      ...(id ? [`[data-badge="${id}"] [data-edit]`] : []),
      "[data-new]",
      "[data-done]",
    );
    setView({ kind: "list" });
  };

  const saved = (badge: BadgeChoice, isNew: boolean) => {
    onChange((list) =>
      isNew
        ? [...list, badge]
        : list.map((one) => (one.id === badge.id ? badge : one)),
    );
    if (shortcut) {
      onPick(badge.id);
      pushToast(t("createdPicked"));
      close();
      return;
    }
    setFlash(badge.id);
    setNotice(t(isNew ? "created" : "saved"));
    backToList(badge.id);
  };

  const editing = view.kind === "form" ? view.badge : null;
  const title =
    view.kind === "list" ? t("mT") : editing ? t("editT") : t("newT");
  const subtitle = view.kind === "list" ? t("mSub") : t("formSub");

  return (
    <dialog
      ref={dialog}
      aria-labelledby="badges-title"
      aria-describedby="badges-sub"
      onClose={onClose}
      className="m-auto max-h-[min(800px,calc(100dvh-24px))] w-[min(640px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border-4 border-ox bg-cream2 p-0 text-ink sh-7 backdrop:bg-ox/60 open:flex"
    >
      <header
        className={cn(
          PAD,
          "flex flex-none items-start gap-3 border-b-[3px] border-ox bg-cream pt-5 pb-4",
        )}
      >
        {view.kind === "form" && !shortcut ? (
          <button
            type="button"
            onClick={() => backToList(editing?.id)}
            aria-label={t("back")}
            title={t("back")}
            className="icon-btn mt-0.5 flex-none bg-cream2 text-ox hover:bg-yolk"
          >
            <BackIcon className="size-[15px] rtl:-scale-x-100" />
          </button>
        ) : (
          <span
            aria-hidden
            className="mt-0.5 grid size-8 flex-none place-items-center rounded-[10px] border-[2.5px] border-ox bg-yolk text-ox"
          >
            <TagIcon className="size-4" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2
            id="badges-title"
            className="display text-[clamp(24px,3vw,30px)] leading-none text-ox"
          >
            {title}
          </h2>
          <p
            id="badges-sub"
            className="mt-1.5 text-[13px] leading-normal font-semibold text-body"
          >
            {subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={t("close")}
          title={t("close")}
          className="icon-btn mt-0.5 flex-none bg-cream2 text-ox hover:bg-red hover:text-white"
        >
          <PlusIcon className="size-4 rotate-45" />
        </button>
      </header>

      {view.kind === "list" ? (
        <>
          <div className={BODY}>
            <BadgeList
              badges={badges}
              flash={flash}
              onChange={onChange}
              onEdit={openForm}
              onRemoved={onRemoved}
              onNotice={setNotice}
              focusSoon={focusSoon}
            />
          </div>
          <ListFooter
            notice={notice}
            onNew={() => openForm(null)}
            onDone={close}
          />
        </>
      ) : (
        <BadgeForm
          key={editing?.id ?? "new"}
          badge={editing}
          onSaved={saved}
          onCancel={shortcut ? close : () => backToList(editing?.id)}
        />
      )}
    </dialog>
  );
}

/**
 * Focus for after the next render: the first of `selectors` that is on screen
 * and enabled. Whatever had focus may have just left the page (a view that
 * was swapped, a row that was deleted), and the keyboard should not land on
 * the page behind the dialog. The first render asks for `[data-autofocus]`.
 */
function useFocusSoon(root: RefObject<HTMLElement | null>) {
  const wanted = useRef<string[]>(["[data-autofocus]"]);
  const [, rerender] = useState(0);

  useEffect(() => {
    const selectors = wanted.current;
    wanted.current = [];
    for (const selector of selectors) {
      const target = root.current?.querySelector<HTMLElement>(selector);
      if (target && !target.matches(":disabled")) {
        target.focus();
        return;
      }
    }
  });

  return (...selectors: string[]) => {
    wanted.current = selectors;
    // So that there is a next render, whatever else happens.
    rerender((n) => n + 1);
  };
}

/* ── The list ────────────────────────────────────────────────────────────── */

function ListFooter({
  notice,
  onNew,
  onDone,
}: {
  notice: string;
  onNew: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("admin.badges");
  const canAdd = useCan()("products", "write");
  return (
    <footer className={FOOT}>
      <p
        role="status"
        className="me-auto flex min-w-0 items-center gap-1.5 text-[12.5px] font-extrabold text-ox"
      >
        {notice && (
          <>
            <span className="grid size-[18px] flex-none place-items-center rounded-full bg-grass">
              <CheckIcon className="size-2.5" />
            </span>
            {notice}
          </>
        )}
      </p>
      {canAdd && (
        <button
          type="button"
          data-new
          onClick={onNew}
          className="btn btn-sm bg-yolk text-ox sh-4 hover:bg-white"
        >
          <PlusIcon className="size-4" />
          {t("add")}
        </button>
      )}
      <button
        type="button"
        data-done
        onClick={onDone}
        className="btn btn-sm bg-red text-white sh-4 hover:bg-ox"
      >
        {t("done")}
      </button>
    </footer>
  );
}

function BadgeList({
  badges,
  flash,
  onChange,
  onEdit,
  onRemoved,
  onNotice,
  focusSoon,
}: {
  badges: BadgeChoice[];
  flash: number | null;
  onChange: Dispatch<SetStateAction<BadgeChoice[]>>;
  onEdit: (badge: BadgeChoice) => void;
  onRemoved: (id: number) => void;
  onNotice: (message: string) => void;
  focusSoon: (...selectors: string[]) => void;
}) {
  const t = useTranslations("admin.badges");
  const te = useTranslations("admin.errors");
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const can = useCan();
  const canEdit = can("products", "edit");
  const canDelete = can("products", "delete");

  /** The badge whose "Delete?" strip is open. */
  const [asking, setAsking] = useState<number | null>(null);
  const removal = useSubmit();
  const [moving, startMoving] = useTransition();
  const [moveError, setMoveError] = useState<string>();

  if (badges.length === 0) {
    return (
      <div className="grid justify-items-center gap-2 rounded-2xl border-[3px] border-dashed border-ox/40 px-5 py-10 text-center">
        <TagIcon className="size-8 text-ox/50" />
        <p className="display text-[26px] leading-none text-ox">
          {t("empty")}
        </p>
        <p className="max-w-[340px] text-[13px] leading-normal font-semibold text-body">
          {t("emptySub")}
        </p>
      </div>
    );
  }

  /**
   * Moves at once and saves behind. If the save fails the list goes back to
   * how it was, with the reason above it.
   */
  const move = (index: number, step: -1 | 1) => {
    const to = index + step;
    if (moving || to < 0 || to >= badges.length) return;
    const before = badges;
    const next = [...badges];
    const [badge] = next.splice(index, 1);
    next.splice(to, 0, badge);

    const button = step < 0 ? "up" : "down";
    focusSoon(
      `[data-badge="${badge.id}"] [data-move="${button}"]`,
      `[data-badge="${badge.id}"] [data-move]`,
    );
    setMoveError(undefined);
    onChange(next);
    startMoving(async () => {
      try {
        const result = await reorderBadges(next.map((one) => one.id));
        if (result.error === undefined) onNotice(t("orderSaved"));
        else {
          onChange(before);
          setMoveError(te(result.error));
        }
      } catch (failure) {
        unstable_rethrow(failure);
        onChange(before);
        setMoveError(te("server"));
      }
    });
  };

  const remove = (badge: BadgeChoice) =>
    removal.submit(
      () => deleteBadge(badge.id),
      () => {
        const index = badges.indexOf(badge);
        const neighbour = badges[index + 1] ?? badges[index - 1];
        focusSoon(
          ...(neighbour ? [`[data-badge="${neighbour.id}"] [data-delete]`] : []),
          "[data-new]",
          "[data-done]",
        );
        setAsking(null);
        onChange((list) => list.filter((one) => one.id !== badge.id));
        onRemoved(badge.id);
        onNotice(t("deleted"));
      },
    );

  const error = removal.error ?? moveError;

  return (
    <div className="grid gap-3">
      {error && <FormAlert message={error} />}
      <ol aria-label={t("listLabel")} className="grid gap-2.5">
        {badges.map((badge, index) => {
          const name = badge.name[lang];
          const count = {
            count: badge.products,
            n: formatNumber(badge.products, locale),
          };
          return (
            <li
              key={badge.id}
              data-badge={badge.id}
              className={cn(
                "rounded-2xl border-[3px] border-ox p-2.5 transition-colors duration-700",
                flash === badge.id ? "bg-yolk/40" : "bg-white",
              )}
            >
              <div className="flex items-center gap-2.5">
                {canEdit && badges.length > 1 && (
                  <span className="grid flex-none gap-1">
                    {([-1, 1] as const).map((step) => (
                      <button
                        key={step}
                        type="button"
                        data-move={step < 0 ? "up" : "down"}
                        onClick={() => move(index, step)}
                        disabled={index + step < 0 || index + step >= badges.length}
                        aria-label={t(step < 0 ? "up" : "down", { name })}
                        title={t(step < 0 ? "up" : "down", { name })}
                        className="grid h-[22px] w-7 place-items-center rounded-lg border-2 border-ox bg-cream text-ox transition-colors hover:bg-yolk disabled:opacity-25 disabled:hover:bg-cream"
                      >
                        <ChevronIcon
                          className={cn("size-3", step < 0 && "rotate-180")}
                        />
                      </button>
                    ))}
                  </span>
                )}

                <div className="grid min-w-0 flex-1 gap-1.5">
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <BadgeChip name={name} tone={badge.tone} />
                    {badge.featured && (
                      <span className="flex items-center gap-1 rounded-full bg-ox px-2 pt-[3px] pb-px text-[9.5px] font-extrabold tracking-[0.12em] text-yolk">
                        <StarIcon className="size-3" />
                        {t("home")}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-bold text-mut">
                    <span dir="ltr" className="font-mono text-[11.5px]">
                      {badge.slug}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{t("products", count)}</span>
                  </span>
                </div>

                <span className="flex flex-none gap-1.5">
                  {canEdit && (
                    <button
                      type="button"
                      data-edit
                      onClick={() => onEdit(badge)}
                      aria-label={t("editA", { name })}
                      title={t("editA", { name })}
                      className="icon-btn bg-yolk text-ox hover:bg-ox hover:text-yolk"
                    >
                      <PencilIcon className="size-[15px]" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      data-delete
                      onClick={() => {
                        focusSoon(`[data-badge="${badge.id}"] [data-keep]`);
                        setAsking(asking === badge.id ? null : badge.id);
                      }}
                      aria-expanded={asking === badge.id}
                      aria-label={t("deleteA", { name })}
                      title={t("deleteA", { name })}
                      className="icon-btn bg-red text-white hover:bg-ox"
                    >
                      <TrashIcon className="size-[15px]" />
                    </button>
                  )}
                </span>
              </div>

              {asking === badge.id && (
                <div className="mt-2.5 grid gap-1.5 rounded-xl border-[3px] border-ox bg-red p-3 text-white">
                  <p className="text-[14px] leading-snug font-extrabold">
                    {t("delQ", { name })}
                  </p>
                  <p className="text-[12.5px] leading-snug font-semibold">
                    {t("delBody", count)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      data-keep
                      onClick={() => {
                        focusSoon(`[data-badge="${badge.id}"] [data-delete]`);
                        setAsking(null);
                      }}
                      className="btn btn-sm bg-cream text-ox sh-4 hover:bg-white"
                    >
                      {t("keep")}
                    </button>
                    <button
                      type="button"
                      disabled={removal.busy}
                      onClick={() => remove(badge)}
                      className="btn btn-sm bg-ox text-cream sh-4 hover:bg-white hover:text-red disabled:opacity-70"
                    >
                      <TrashIcon className="size-4" />
                      {t("delBtn")}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ── New or edit ─────────────────────────────────────────────────────────── */

/** The slug the English name gives, cut to fit. */
const slugOf = (name: string) =>
  slugify(name).slice(0, BADGE_SLUG_MAX).replace(/-+$/, "");

function BadgeForm({
  badge,
  onSaved,
  onCancel,
}: {
  badge: BadgeChoice | null;
  onSaved: (badge: BadgeChoice, isNew: boolean) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("admin.badges");
  const tc = useTranslations("admin.c");
  const tv = useTranslations("admin.validation");
  const locale = useLocale();

  const form = useForm<BadgeValues>({
    resolver: zodResolver(badgeSchema(tv)),
    mode: "onTouched",
    defaultValues: badge
      ? {
          nameEn: badge.name.en,
          nameAr: badge.name.ar,
          slug: badge.slug,
          tone: badge.tone,
          featured: badge.featured,
          eyebrowEn: badge.section.eyebrow.en,
          eyebrowAr: badge.section.eyebrow.ar,
          titleEn: badge.section.title.en,
          titleAr: badge.section.title.ar,
          subtitleEn: badge.section.subtitle.en,
          subtitleAr: badge.section.subtitle.ar,
          linkLabelEn: badge.section.linkLabel.en,
          linkLabelAr: badge.section.linkLabel.ar,
          linkHref: badge.section.linkHref,
        }
      : {
          nameEn: "",
          nameAr: "",
          slug: "",
          tone: "yolk",
          featured: false,
          eyebrowEn: "",
          eyebrowAr: "",
          titleEn: "",
          titleAr: "",
          subtitleEn: "",
          subtitleAr: "",
          linkLabelEn: "",
          linkLabelAr: "",
          linkHref: BADGE_MENU,
        },
  });
  const { errors, isSubmitted } = form.formState;

  // A new badge's slug follows the English name until someone types in it.
  // An existing one stays put unless asked: something may already use it.
  const [follow, setFollow] = useState(!badge);
  const fillSlug = () =>
    form.setValue("slug", slugOf(form.getValues("nameEn")), {
      shouldDirty: true,
      shouldValidate: isSubmitted || Boolean(errors.slug),
    });

  const { submit, busy, error } = useSubmit((field, message) =>
    form.setError(field as keyof BadgeValues, { message }, { shouldFocus: true }),
  );

  const onSubmit = form.handleSubmit((values) =>
    submit(
      () => (badge ? updateBadge(badge.id, values) : createBadge(values)),
      (result) => onSaved(result.badge, !badge),
    ),
  );

  const max = formatNumber(BADGE_NAME_MAX, locale);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        // The product form is an ancestor in React's tree, if not the page's.
        event.stopPropagation();
        void onSubmit(event);
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className={cn(BODY, "grid content-start gap-4")}>
        <FormAlert message={error} />
        <Pair>
          <CopyInput
            lang="en"
            autoFocus
            label={t("nameEn")}
            placeholder={t("nameEnPh")}
            hint={t("nameHint", { max })}
            maxLength={BADGE_NAME_MAX}
            error={errors.nameEn?.message}
            registration={form.register("nameEn", {
              onChange: () => {
                if (follow) fillSlug();
              },
            })}
          />
          <CopyInput
            lang="ar"
            label={t("nameAr")}
            placeholder={t("nameArPh")}
            hint={t("nameHint", { max })}
            maxLength={BADGE_NAME_MAX}
            error={errors.nameAr?.message}
            registration={form.register("nameAr")}
          />
        </Pair>
        <SlugInput
          placeholder={t("slugPh")}
          hint={t("slugHint")}
          maxLength={BADGE_SLUG_MAX}
          error={errors.slug?.message}
          registration={form.register("slug", {
            onChange: () => setFollow(false),
          })}
          onGenerate={() => {
            setFollow(true);
            fillSlug();
          }}
        />
        <ToneField control={form.control} register={form.register} />
        <Preview control={form.control} />
        <HomeSection
          control={form.control}
          register={form.register}
          errors={errors}
          onFeature={(on) => {
            form.setValue("featured", on, { shouldDirty: true });
            if (!on) return;
            // A headline to start from: the badge's own name, as the
            // site's headlines are written.
            const [nameEn, nameAr, titleEn, titleAr] = form.getValues([
              "nameEn",
              "nameAr",
              "titleEn",
              "titleAr",
            ]);
            if (!titleEn.trim() && nameEn.trim()) {
              form.setValue("titleEn", nameEn.trim().toUpperCase(), {
                shouldDirty: true,
              });
            }
            if (!titleAr.trim() && nameAr.trim()) {
              form.setValue("titleAr", nameAr.trim(), { shouldDirty: true });
            }
          }}
          onLink={(href) =>
            form.setValue("linkHref", href, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
        />
      </div>

      {/* On a phone: one button a row, the one that saves on top. */}
      <footer
        className={cn(
          FOOT,
          "max-[480px]:flex-col-reverse max-[480px]:items-stretch",
        )}
      >
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-sm bg-cream2 text-ox sh-4 hover:bg-white"
        >
          {tc("cancel")}
        </button>
        <SubmitButton busy={busy} busyLabel={tc("saving")}>
          <CheckIcon className="size-4" />
          {badge ? tc("saveChanges") : t("create")}
        </SubmitButton>
      </footer>
    </form>
  );
}

function ToneField({
  control,
  register,
}: {
  control: Control<BadgeValues>;
  register: UseFormRegister<BadgeValues>;
}) {
  const t = useTranslations("admin.badges");
  const tone = useWatch({ control, name: "tone" });
  return (
    <fieldset className="grid min-w-0 gap-[7px]">
      <legend className="field-label mb-[7px]">{t("tone")}</legend>
      <div className="flex flex-wrap items-center gap-2.5">
        {BADGE_TONES.map((one) => (
          <label key={one} title={t(`tones.${one}`)} className="cursor-pointer">
            <input
              type="radio"
              value={one}
              {...register("tone")}
              aria-label={t(`tones.${one}`)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "grid size-10 place-items-center rounded-full border-[3px] border-ox transition-transform peer-checked:scale-110 peer-checked:shadow-[0_0_0_3px_var(--color-cream2),0_0_0_6px_var(--color-ox)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-red hover:scale-105",
                BADGE_TONE[one],
              )}
            >
              {tone === one && <CheckIcon className="size-4" />}
            </span>
          </label>
        ))}
        <span className="ms-1 text-[12.5px] font-extrabold text-body">
          {t(`tones.${tone}`)}
        </span>
      </div>
    </fieldset>
  );
}

/**
 * The badge's own section on the home page: a switch, and once it is on, the
 * words around the products wearing it, with a picture of how it will look.
 */
function HomeSection({
  control,
  register,
  errors,
  onFeature,
  onLink,
}: {
  control: Control<BadgeValues>;
  register: UseFormRegister<BadgeValues>;
  errors: FieldErrors<BadgeValues>;
  onFeature: (on: boolean) => void;
  onLink: (href: string) => void;
}) {
  const t = useTranslations("admin.badges");
  const locale = useLocale();
  const featured = useWatch({ control, name: "featured" });
  const max = (n: number) => formatNumber(n, locale);

  return (
    <section
      aria-labelledby="badge-home-t"
      className={cn(
        "grid gap-4 rounded-[20px] border-[3px] border-ox p-3.5 transition-colors",
        featured ? "bg-white" : "bg-cream2",
      )}
    >
      <h3 id="badge-home-t" className="sr-only">
        {t("sec.t")}
      </h3>
      <Switch
        checked={featured}
        onChange={onFeature}
        label={t("featured")}
        description={t("featuredSub")}
      />

      {featured && (
        <div className="grid gap-4 border-t-[3px] border-dashed border-ox/25 pt-4">
          <Pair>
            <CopyInput
              lang="en"
              label={t("sec.titleEn")}
              placeholder={t("sec.titleEnPh")}
              maxLength={160}
              error={errors.titleEn?.message}
              registration={register("titleEn")}
            />
            <CopyInput
              lang="ar"
              label={t("sec.titleAr")}
              placeholder={t("sec.titleArPh")}
              maxLength={160}
              error={errors.titleAr?.message}
              registration={register("titleAr")}
            />
          </Pair>
          <Pair>
            <CopyInput
              lang="en"
              label={t("sec.eyebrowEn")}
              hint={t("sec.eyebrowHint")}
              maxLength={120}
              error={errors.eyebrowEn?.message}
              registration={register("eyebrowEn")}
            />
            <CopyInput
              lang="ar"
              label={t("sec.eyebrowAr")}
              hint={t("sec.eyebrowHint")}
              maxLength={120}
              error={errors.eyebrowAr?.message}
              registration={register("eyebrowAr")}
            />
          </Pair>
          <Pair>
            <CopyInput
              lang="en"
              long
              label={t("sec.subtitleEn")}
              hint={t("sec.optional", { max: max(500) })}
              maxLength={500}
              error={errors.subtitleEn?.message}
              registration={register("subtitleEn")}
            />
            <CopyInput
              lang="ar"
              long
              label={t("sec.subtitleAr")}
              hint={t("sec.optional", { max: max(500) })}
              maxLength={500}
              error={errors.subtitleAr?.message}
              registration={register("subtitleAr")}
            />
          </Pair>
          <Pair>
            <CopyInput
              lang="en"
              label={t("sec.buttonEn")}
              placeholder={t("sec.buttonEnPh")}
              hint={t("sec.buttonHint")}
              maxLength={80}
              error={errors.linkLabelEn?.message}
              registration={register("linkLabelEn")}
            />
            <CopyInput
              lang="ar"
              label={t("sec.buttonAr")}
              placeholder={t("sec.buttonArPh")}
              hint={t("sec.buttonHint")}
              maxLength={80}
              error={errors.linkLabelAr?.message}
              registration={register("linkLabelAr")}
            />
          </Pair>
          <Destination
            control={control}
            register={register}
            error={errors.linkHref?.message}
            onPick={onLink}
          />
          <SectionPreview control={control} />
        </div>
      )}
    </section>
  );
}

const OTHER = "other";
const OWN = Object.values<string>(OWN_CONTACTS);
const LISTED = [BADGE_MENU, ...PAGE_PATHS.map(({ path }) => path), ...OWN];

/**
 * Where the section's button leads: the menu showing only this badge's
 * products to begin with, a page of the site, one of the shop's contacts, or
 * any address typed in.
 */
function Destination({
  control,
  register,
  error,
  onPick,
}: {
  control: Control<BadgeValues>;
  register: UseFormRegister<BadgeValues>;
  error?: string;
  onPick: (href: string) => void;
}) {
  const t = useTranslations("admin.badges.sec");
  const tc = useTranslations("admin.cust");
  const [href, slug] = useWatch({ control, name: ["linkHref", "slug"] });
  // Typing "/about#team" passes "/" on the way: the box stays open until
  // something is picked from the list.
  const [typing, setTyping] = useState(false);
  const typed = typing || !LISTED.includes(href);

  return (
    <div className="grid min-w-0 gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))]">
      <Field
        label={t("dest")}
        hint={
          !typed && href === BADGE_MENU
            ? t("destMenuHint", { path: `/menu?badge=${slug || "…"}` })
            : undefined
        }
        error={typed ? undefined : error}
        className="content-start"
      >
        {(props) => (
          <span className="relative block">
            <select
              {...props}
              value={typed ? OTHER : href}
              onChange={(event) => {
                const next = event.target.value;
                setTyping(next === OTHER);
                onPick(next === OTHER ? "" : next);
              }}
              className={cn(props.className, "field-admin field-select pe-11 font-bold")}
            >
              <option value={BADGE_MENU}>{t("destMenu")}</option>
              <optgroup label={tc("link.pages")}>
                {PAGE_PATHS.map(({ page, path }) => (
                  <option key={path} value={path}>
                    {tc(`pages.${page}`)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={tc("link.own")}>
                {Object.entries(OWN_CONTACTS).map(([key, address]) => (
                  <option key={address} value={address}>
                    {tc(`link.${key}`)}
                  </option>
                ))}
              </optgroup>
              <optgroup label={tc("link.else")}>
                <option value={OTHER}>{tc("link.other")}</option>
              </optgroup>
            </select>
            <ChevronIcon className="pointer-events-none absolute inset-y-0 end-4 my-auto size-3.5 text-ox" />
          </span>
        )}
      </Field>
      {typed && (
        <Field
          label={tc("f.href")}
          hint={tc("f.hrefHint")}
          error={error}
          className="content-start"
        >
          {(props) => (
            <input
              {...props}
              {...register("linkHref")}
              dir="ltr"
              inputMode="url"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="https://"
              maxLength={500}
              className={cn(props.className, "field-admin")}
            />
          )}
        </Field>
      )}
    </div>
  );
}

/**
 * The section's opening as the home page will show it, in each language: the
 * sticker, the headline in the badge's colour, the words under it, the button.
 */
function SectionPreview({ control }: { control: Control<BadgeValues> }) {
  const t = useTranslations("admin.badges");
  const values = useWatch({ control });
  const tone = values.tone ?? "yolk";
  const line = (en?: string, ar?: string) => ({
    en: en?.trim() ?? "",
    ar: ar?.trim() ?? "",
  });
  const name = line(values.nameEn, values.nameAr);
  const eyebrow = line(values.eyebrowEn, values.eyebrowAr);
  const title = line(values.titleEn, values.titleAr);
  const subtitle = line(values.subtitleEn, values.subtitleAr);
  const button = line(values.linkLabelEn, values.linkLabelAr);

  return (
    <div className="grid gap-[7px]">
      <span className="field-label">{t("sec.preview")}</span>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr))]">
        {(["en", "ar"] as const).map((lang) => (
          <div
            key={lang}
            lang={lang}
            dir={lang === "ar" ? "rtl" : "ltr"}
            className="relative grid min-w-0 content-start gap-2 overflow-hidden rounded-[18px] border-[3px] border-ox bg-cream p-3.5"
          >
            <span
              aria-hidden
              className={cn(
                "absolute -end-8 -top-8 size-24 rounded-full opacity-25",
                BADGE_BLOB[tone],
              )}
            />
            <span
              className={cn(
                "relative justify-self-start truncate rounded-full border-2 border-ox px-2.5 pt-[3px] pb-px text-[9.5px] font-extrabold tracking-[0.18em] uppercase -rotate-2 max-w-full",
                BADGE_TONE[tone],
              )}
            >
              {eyebrow[lang] || name[lang] || t(lang === "en" ? "pvEn" : "pvAr")}
            </span>
            <span
              className={cn(
                "display ink-2 relative text-[26px] leading-[0.95] break-words",
                BADGE_TITLE[tone],
              )}
            >
              {title[lang] || t("sec.pvTitle")}
            </span>
            <span className="relative line-clamp-2 text-[11.5px] font-semibold whitespace-pre-line text-ox empty:hidden">
              {subtitle[lang]}
            </span>
            <span className="relative mt-1 flex items-center justify-between gap-2">
              <span aria-hidden className="flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-7 w-6 rounded-md border-2 border-ox bg-cream2"
                  />
                ))}
              </span>
              {button[lang] && (
                <span className="truncate rounded-full border-2 border-ox bg-cream2 px-2.5 pt-1 pb-0.5 text-[9.5px] font-extrabold tracking-[0.12em] text-ox">
                  {button[lang]}{" "}
                  <span aria-hidden className="inline-block rtl:-scale-x-100">
                    →
                  </span>
                </span>
              )}
            </span>
            <span className="absolute end-2.5 top-2.5">
              <LangTag lang={lang} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The sticker as each language's menu will wear it, names as typed. */
function Preview({ control }: { control: Control<BadgeValues> }) {
  const t = useTranslations("admin.badges");
  const [nameEn, nameAr, tone] = useWatch({
    control,
    name: ["nameEn", "nameAr", "tone"],
  });
  const badge = {
    name: { en: nameEn.trim() || t("pvEn"), ar: nameAr.trim() || t("pvAr") },
    tone,
  };

  return (
    <div className="grid gap-[7px]">
      <span className="field-label">{t("preview")}</span>
      <div className="grid gap-3 rounded-2xl border-[3px] border-ox bg-ox p-3 pt-6 [grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))]">
        {(["en", "ar"] as const).map((lang) => (
          <div
            key={lang}
            lang={lang}
            dir={lang === "ar" ? "rtl" : "ltr"}
            className="relative grid gap-2 rounded-[18px] border-[3px] border-ox bg-cream2 p-2.5 pt-3"
          >
            <ProductBadge badge={badge} lang={lang} />
            <div
              aria-hidden
              className="aspect-[2.4] rounded-xl border-[2.5px] border-ox bg-cream"
            />
            <div aria-hidden className="grid gap-1.5">
              <span className="h-2.5 w-3/4 rounded-full bg-ox/20" />
              <span className="h-2 w-1/2 rounded-full bg-ox/10" />
            </div>
            <span className="absolute end-2.5 bottom-2.5">
              <LangTag lang={lang} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
