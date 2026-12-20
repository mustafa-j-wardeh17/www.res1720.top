"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  get,
  useFieldArray,
  useFormContext,
  useFormState,
  useWatch,
} from "react-hook-form";
import {
  blankRow,
  inputsOf,
  MAX_ROWS,
  type CopyDef,
  type FieldDef,
  type ListDef,
} from "@/lib/page-settings";
import type { Photo } from "@/lib/schemas/catalogue";
import { cn, formatNumber } from "@/lib/utils";
import {
  ChevronIcon,
  ImageIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/ui/icons";
import { FormPhoto } from "@/components/admin/catalogue/photo-parts";
import { AccessContext, useAccess } from "./access";
import { useEditor } from "./editor";
import {
  CopyField,
  DayField,
  EmailField,
  IconField,
  ImageField,
  LinkField,
  MoneyField,
  MonthField,
  PhoneField,
  RatingField,
  TimeField,
  UrlField,
  YearField,
} from "./inputs";

type Kind<K extends FieldDef["kind"]> = Extract<FieldDef, { kind: K }>;

/**
 * Draws one field of `lib/page-settings.ts`. `base` is the path of the record
 * it edits.
 */
export function FieldView({ field, base }: { field: FieldDef; base: string }) {
  const { edit } = useAccess();
  // A list decides for each of its rows; everything else is one answer, and a
  // disabled fieldset switches off whatever kind of control is inside it.
  if (edit || field.kind === "list") {
    return <FieldControl field={field} base={base} />;
  }
  return (
    <fieldset disabled className="min-w-0">
      <FieldControl field={field} base={base} />
    </fieldset>
  );
}

function FieldControl({ field, base }: { field: FieldDef; base: string }) {
  switch (field.kind) {
    case "copy":
      return <CopyField field={field} base={base} />;
    case "image":
      return <ImageField field={field} base={base} />;
    case "link":
      return <LinkField field={field} base={base} />;
    case "url":
      return <UrlField field={field} base={base} />;
    case "icon":
      return <IconField field={field} base={base} />;
    case "rating":
      return <RatingField field={field} base={base} />;
    case "year":
      return <YearField field={field} base={base} />;
    case "month":
      return <MonthField field={field} base={base} />;
    case "day":
      return <DayField field={field} base={base} />;
    case "time":
      return <TimeField field={field} base={base} />;
    case "whatsapp":
    case "phone":
      return <PhoneField field={field} base={base} />;
    case "email":
      return <EmailField field={field} base={base} />;
    case "money":
      return <MoneyField field={field} base={base} />;
    case "row":
      return (
        <div
          className={cn(
            "grid gap-3.5",
            // Days and hours are short; a phone number is not.
            field.fields.length > 3
              ? "[grid-template-columns:repeat(auto-fit,minmax(130px,1fr))]"
              : "[grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr))]",
          )}
        >
          {field.fields.map((child, i) => (
            <FieldView key={i} field={child} base={base} />
          ))}
        </div>
      );
    case "group":
      return <Group field={field} base={base} />;
    case "list":
      return <ListField field={field} base={base} />;
  }
}

function Group({ field, base }: { field: Kind<"group">; base: string }) {
  const t = useTranslations("admin.cust");
  return (
    <fieldset className="min-w-0 rounded-[20px] border-[3px] border-ox/25 bg-cream p-4">
      <legend className="display px-2 text-[19px] leading-none text-red">
        {t(`g.${field.title}`)}
      </legend>
      <div className="grid grid-cols-1 gap-3.5">
        {field.fields.map((child, i) => (
          <FieldView key={i} field={child} base={base} />
        ))}
      </div>
    </fieldset>
  );
}

/* ── Lists ───────────────────────────────────────────────────────────────── */

type Row = Record<string, unknown>;

/** A list of single lines shows them all; anything bigger folds its rows. */
const oneLiner = ({ fields }: ListDef): CopyDef | null =>
  fields.length === 1 && fields[0].kind === "copy" ? fields[0] : null;

function ListField({ field, base }: { field: ListDef; base: string }) {
  const t = useTranslations("admin.cust");
  const locale = useLocale();
  const name = `${base}.${field.name}`;
  const access = useAccess();
  const { round, sending } = useEditor();
  const { control, getValues } = useFormContext();
  const { fields, append, insert, remove, move } = useFieldArray({
    control,
    name,
    // Rows carry their own database `id`; leave it alone.
    keyName: "rowKey",
  });
  const { errors } = useFormState({ name });

  // Rows that are not as they start: folded, or open when they are new.
  const [toggled, setToggled] = useState<ReadonlySet<unknown>>(new Set());
  const [removed, setRemoved] = useState<{
    row: Row;
    index: number;
    round: number;
  }>();

  // A photo is delivered to the place its row had when it was chosen.
  const locked = sending.some(({ target }) => target?.startsWith(`${name}.`));
  const full = fields.length >= MAX_ROWS;
  const itemName = (index: number) =>
    t("itemName", {
      item: t(`l.${field.list}.item`),
      n: formatNumber(index + 1, locale),
    });

  // Until the form starts over, a removed row can come back where it was.
  const undoAt =
    removed?.round === round ? Math.min(removed.index, fields.length) : -1;
  const undo = removed && undoAt >= 0 && (
    <UndoRow
      key="undo"
      label={t("removed", { item: itemName(removed.index) })}
      disabled={locked}
      onUndo={() => {
        insert(undoAt, removed.row, { shouldFocus: false });
        setRemoved(undefined);
      }}
    />
  );

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <div className="flex items-center gap-2.5">
        <h4 className="display text-[21px] leading-none text-red">
          {t(`l.${field.list}.title`)}
        </h4>
        <span className="rounded-full bg-ox px-2.5 pt-1 pb-0.5 text-[11px] font-extrabold text-yolk">
          {formatNumber(fields.length, locale)}
        </span>
        {field.optional && (
          <span className="text-[12px] font-bold text-mut">
            {t("optional")}
          </span>
        )}
      </div>

      {(fields.length > 0 || undo) && (
        <ol className="grid grid-cols-1 gap-2.5">
          {fields.flatMap((row, i) => {
            // Not in the database yet: whoever added it may fill it in, and
            // change their mind.
            const id = (row as Row).id;
            const isNew = id === undefined;
            const key = id ?? row.rowKey;
            const at = `${name}.${i}`;
            return [
              undoAt === i && undo,
              <AccessContext
                key={row.rowKey}
                value={{ ...access, edit: access.edit || isNew }}
              >
                <ListRow
                  field={field}
                  base={at}
                  name={itemName(i)}
                  // One with a mistake in it stays open until that is gone.
                  open={isNew !== toggled.has(key) || Boolean(get(errors, at))}
                  onToggle={() =>
                    setToggled((all) => {
                      const next = new Set(all);
                      if (!next.delete(key)) next.add(key);
                      return next;
                    })
                  }
                  onMoveUp={
                    access.edit && !locked && i > 0
                      ? () => move(i, i - 1)
                      : undefined
                  }
                  onMoveDown={
                    access.edit && !locked && i < fields.length - 1
                      ? () => move(i, i + 1)
                      : undefined
                  }
                  canRemove={access.delete || isNew}
                  onRemove={
                    locked
                      ? undefined
                      : () => {
                          setRemoved({ row: getValues(at), index: i, round });
                          remove(i);
                        }
                  }
                />
              </AccessContext>,
            ];
          })}
          {undoAt === fields.length && undo}
        </ol>
      )}

      {fields.length === 0 && !field.optional && (
        <p className="text-[13px] leading-normal font-semibold text-body">
          {t("emptyList")}
        </p>
      )}

      {access.write && (
        <button
          type="button"
          disabled={full}
          onClick={() => append(blankRow(field.fields))}
          className="flex items-center justify-center gap-2 rounded-[18px] border-[3px] border-dashed border-ox px-4 pt-3.5 pb-2.5 text-[12px] font-extrabold tracking-[0.14em] text-ox transition-colors enabled:hover:bg-yolk disabled:opacity-60"
        >
          {!full && <PlusIcon className="size-4" />}
          {full
            ? t("listFull", { n: formatNumber(MAX_ROWS, locale) })
            : t(`l.${field.list}.add`)}
        </button>
      )}
    </div>
  );
}

function UndoRow({
  label,
  disabled,
  onUndo,
}: {
  label: string;
  disabled: boolean;
  onUndo: () => void;
}) {
  const t = useTranslations("admin.cust");
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border-[3px] border-dashed border-ox/50 px-4 py-2.5">
      <span role="status" className="text-[13px] font-bold text-body">
        {label}
      </span>
      <button
        type="button"
        // The button that was just pressed is gone; this is the next thing.
        autoFocus
        disabled={disabled}
        onClick={onUndo}
        className="chip bg-yolk text-ox hover:bg-ox hover:text-yolk"
      >
        {t("undo")}
      </button>
    </li>
  );
}

function ListRow({
  field,
  base,
  name,
  open,
  onToggle,
  onMoveUp,
  onMoveDown,
  canRemove,
  onRemove,
}: {
  field: ListDef;
  base: string;
  name: string;
  open: boolean;
  onToggle: () => void;
  /** Absent when there is nowhere to go, or no permission. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canRemove: boolean;
  onRemove?: () => void;
}) {
  const t = useTranslations("admin.cust");
  const { edit } = useAccess();
  const line = oneLiner(field);

  const buttons = (
    <span className="relative z-[1] flex flex-none gap-1.5">
      <RowButton label={t("moveUp", { item: name })} onClick={onMoveUp}>
        ↑
      </RowButton>
      <RowButton label={t("moveDown", { item: name })} onClick={onMoveDown}>
        ↓
      </RowButton>
      {canRemove && (
        <button
          type="button"
          title={t("remove", { item: name })}
          aria-label={t("remove", { item: name })}
          disabled={!onRemove}
          onClick={onRemove}
          className="icon-btn bg-red text-white enabled:hover:bg-ox disabled:opacity-35"
        >
          <TrashIcon className="size-[15px]" />
        </button>
      )}
    </span>
  );

  if (line) {
    return (
      <li className="flex flex-wrap items-start gap-2.5 rounded-[18px] border-[3px] border-ox bg-cream p-2.5">
        <fieldset disabled={!edit} className="min-w-0 flex-[1_1_240px]">
          <CopyField field={line} base={base} compact={name} />
        </fieldset>
        <span className="ms-auto py-1.5">{buttons}</span>
      </li>
    );
  }

  return (
    <li className="min-w-0 overflow-hidden rounded-[20px] border-[3px] border-ox bg-cream">
      {/* Like the card around it: the whole bar opens the row. */}
      <div
        className={cn(
          "relative flex items-center gap-3 p-2.5 transition-colors has-[[aria-expanded]:focus-visible]:bg-yolk has-[[aria-expanded]:hover]:bg-yolk/45",
          open && "border-b-[3px] border-ox/25",
        )}
      >
        <RowSummary
          field={field}
          base={base}
          name={name}
          open={open}
          onToggle={onToggle}
        />
        {buttons}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none me-1 flex-none text-ox transition-transform duration-300 max-sm:hidden",
            open && "rotate-180",
          )}
        >
          <ChevronIcon className="size-4" />
        </span>
      </div>
      {open && (
        <div className="grid grid-cols-1 gap-3.5 p-3.5">
          {field.fields.map((child, i) => (
            <FieldView key={i} field={child} base={base} />
          ))}
        </div>
      )}
    </li>
  );
}

/** What a folded row says about itself: its photo and its first two texts. */
function RowSummary({
  field,
  base,
  name,
  open,
  onToggle,
}: {
  field: ListDef;
  base: string;
  name: string;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("admin.cust");
  const locale = useLocale();
  const row = (useWatch({ name: base }) ?? {}) as Row;

  const inputs = inputsOf(field.fields);
  const image = inputs.find(({ kind }) => kind === "image");
  const photo = image && (row[image.name] as Photo | null);
  const [first = "", second = ""] = inputs
    .filter(({ kind }) => kind === "copy")
    .map((copy) =>
      String(row[`${copy.name}${locale === "ar" ? "Ar" : "En"}`] ?? "").trim(),
    );

  return (
    <>
      {image && (
        <span
          aria-hidden
          className="grid size-12 flex-none place-items-center overflow-hidden rounded-[12px] border-[2.5px] border-ox bg-white text-ox"
        >
          {photo ? (
            <FormPhoto src={photo.src} className="object-cover" />
          ) : (
            <ImageIcon className="size-5 opacity-50" />
          )}
        </span>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="grid min-w-0 flex-1 gap-1 text-start after:absolute after:inset-0"
      >
        <span className="text-[10.5px] font-extrabold tracking-[0.14em] text-mut">
          {name}
        </span>
        <span className="truncate text-[14px] leading-tight font-extrabold text-ox">
          {first || t("emptyRow")}
          {!open && second && (
            <span className="font-semibold text-body"> — {second}</span>
          )}
        </span>
      </button>
    </>
  );
}

function RowButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={!onClick}
      onClick={onClick}
      className="icon-btn bg-cream2 text-[15px] leading-none font-extrabold text-ox enabled:hover:bg-yolk disabled:cursor-default disabled:opacity-35"
    >
      {children}
    </button>
  );
}
