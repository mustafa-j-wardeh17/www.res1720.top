import { get, set, type FieldErrors, type FieldValues } from "react-hook-form";
import {
  inputsOf,
  RECORDS,
  recordKey,
  TABS,
  type FieldDef,
  type PageSettings,
  type SectionDef,
  type TabKey,
} from "@/lib/page-settings";
import { localizeDigits } from "@/lib/utils";

/** The path of the record a card edits. Three cards of "General" share one. */
export const basePath = (tab: TabKey, section: SectionDef) =>
  `${tab}.${recordKey(section)}`;

export const cardId = (tab: TabKey, section: SectionDef) =>
  `${tab}-${section.key}`;

/** Boxes for numbers, which show the digits of the page's language. */
const WITH_DIGITS = ["year", "money", "whatsapp", "phone"];

/** What the form starts from. Saving turns the digits back. */
export function toForm(settings: PageSettings, locale: string): PageSettings {
  if (locale !== "ar") return settings;
  const form = structuredClone(settings);
  for (const { path, fields } of RECORDS) {
    for (const { kind, name } of inputsOf(fields)) {
      const value = get(form, `${path}.${name}`);
      if (WITH_DIGITS.includes(kind) && value) {
        set(form, `${path}.${name}`, localizeDigits(value, locale));
      }
    }
  }
  return form;
}

/** The names of a card's values, lists as a whole. */
const namesOf = (section: SectionDef) => [
  "visible",
  ...inputsOf(section.fields).flatMap((field) =>
    field.kind === "copy"
      ? [`${field.name}En`, `${field.name}Ar`]
      : [field.name],
  ),
];

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

const CARDS = TABS.flatMap(({ key: tab, sections }) =>
  sections.map((section) => ({
    id: cardId(tab, section),
    path: basePath(tab, section),
    names: namesOf(section),
  })),
);

/** The ids of the cards where something is not as it was saved. */
export const changedCards = (values: FieldValues, saved: FieldValues) =>
  CARDS.filter(({ path, names }) =>
    names.some(
      (name) =>
        !same(get(values, `${path}.${name}`), get(saved, `${path}.${name}`)),
    ),
  ).map(({ id }) => id);

/** The paths of the records those cards belong to: what a save sends. */
export function changedRecords(values: FieldValues, saved: FieldValues) {
  const changed = changedCards(values, saved);
  return [
    ...new Set(
      CARDS.filter(({ id }) => changed.includes(id)).map(({ path }) => path),
    ),
  ];
}

/** The path of the first input with an error in it, reading down the card. */
export function firstError(
  errors: FieldErrors,
  base: string,
  fields: FieldDef[],
): string | undefined {
  for (const field of inputsOf(fields)) {
    const name = `${base}.${field.name}`;
    if (field.kind === "list") {
      const rows = (get(errors, name) ?? []) as unknown[];
      for (let i = 0; i < rows.length; i += 1) {
        const found = rows[i]
          ? firstError(errors, `${name}.${i}`, field.fields)
          : undefined;
        if (found) return found;
      }
    } else {
      const names = field.kind === "copy" ? [`${name}En`, `${name}Ar`] : [name];
      const found = names.find((path) => get(errors, path));
      if (found) return found;
    }
  }
}
