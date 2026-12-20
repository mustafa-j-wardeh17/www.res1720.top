"use server";

import { updateTag as clearTag } from "next/cache";
import { forgetHot } from "@/lib/hot-cache";

/** Clears the tag and this process's few-second copies (lib/hot-cache.ts). */
function updateTag(tag: string) {
  clearTag(tag);
  forgetHot();
}
import { get, set } from "react-hook-form";
import { isAllowed } from "@/lib/auth/permissions";
import { adminAllowed, requirePermission } from "@/lib/auth/session";
import {
  getPageSettings,
  isSitePage,
  readFields,
  SECTION_INCLUDE,
  withInputsByField,
  type SectionRow,
} from "@/lib/data/pages";
import { PAGE_SETTINGS_TAG, SHOP_ID } from "@/lib/data/shop";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { InputField, SectionKey } from "@/lib/generated/prisma/enums";
import {
  inputsOf,
  RECORDS,
  type FieldDef,
  type ListDef,
  type PageSettings,
  type RecordDef,
  type SettingsRecord,
} from "@/lib/page-settings";
import { prisma } from "@/lib/prisma";
import type { Photo } from "@/lib/schemas/catalogue";
import { recordSchema } from "@/lib/schemas/page-settings";
import {
  claimUploads,
  deleteUploads,
  forgetStagedUploads,
} from "@/lib/uploads";
import { DUPLICATE, refusal, Refused } from "./refusal";
import { silent, type Result } from "./result";

/*
 * Saving the customization page.
 *
 * The form sends the records that were changed, whole, by their path:
 * `{ "home.hero": {…}, "general.shop": {…} }`. They are saved together or not at
 * all. What was changed inside them is worked out here, against the database,
 * because that decides which permission it takes:
 *
 *   edit     change a text, a picture, a switch, or the order of a list
 *   write    add a row to a list
 *   delete   take one away
 */

type Values = Record<string, unknown>;
type Row = Values & { id?: number };
type May = Record<"write" | "edit" | "delete", boolean>;

/** What happened to files, so that they can follow the database's decision. */
interface Files {
  added: string[];
  dropped: string[];
  used: string[];
}

/** The section being saved. */
interface Job {
  /** Its path, for saying which one could not be saved. */
  field: string;
  sectionId: number;
  may: May;
  files: Files;
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

const listsOf = (fields: FieldDef[]) =>
  inputsOf(fields).filter((field): field is ListDef => field.kind === "list");

const without = (values: Values, names: string[]) =>
  Object.fromEntries(
    Object.entries(values).filter(([name]) => !names.includes(name)),
  );

export async function savePageSettings(
  changes: Record<string, SettingsRecord>,
): Promise<Result<{ settings: PageSettings }>> {
  const user = await requirePermission("customization", "read");
  if (!(await adminAllowed())) return { error: "throttled" };
  const may: May = {
    write: isAllowed(user, "customization", "write"),
    edit: isAllowed(user, "customization", "edit"),
    delete: isAllowed(user, "customization", "delete"),
  };

  // Always in the same order, so that two people saving the same two sections
  // never wait for each other.
  const edits: { record: RecordDef; values: Values }[] = [];
  for (const record of changes ? RECORDS : []) {
    if (!Object.hasOwn(changes, record.path)) continue;
    const parsed = recordSchema(record, silent).safeParse(changes[record.path]);
    if (!parsed.success) return { error: "invalid" };
    edits.push({ record, values: parsed.data });
  }
  // Nothing, or something that is not a record.
  if (edits.length === 0 || edits.length < Object.keys(changes).length) {
    return { error: "invalid" };
  }

  const files: Files = { added: [], dropped: [], used: [] };
  try {
    await prisma.$transaction(
      async (tx) => {
        for (const { record, values } of edits) {
          if (record.table === "section") {
            await saveSection(tx, record, values, may, files);
          } else {
            await saveFacts(tx, record, values, may);
          }
        }
      },
      { timeout: 20_000 },
    );
  } catch (error) {
    await deleteUploads(files.added);
    return refusal(error);
  }

  await deleteUploads(files.dropped);
  await forgetStagedUploads(files.used);
  updateTag(PAGE_SETTINGS_TAG);
  // Back to the form, which now starts from here: new rows have their ids.
  return { settings: await getPageSettings() };
}

/* ── One row: the shop, or what search engines see ───────────────────────── */

async function saveFacts(
  tx: Prisma.TransactionClient,
  { path: field, tab, table }: RecordDef,
  { version, ...data }: Values,
  may: May,
) {
  if (!may.edit) throw new Refused({ error: "notAllowed", field });
  const stale = new Refused({ error: "stale", field });
  const updatedAt = new Date((version as string) || 0);

  // The version is part of the question, so of two people saving at the same
  // moment only one gets an answer.
  const save = async (
    create: () => Promise<unknown>,
    update: () => Promise<{ count: number }>,
  ) => {
    if (!version) {
      await create().catch((error) => {
        throw error.code === DUPLICATE ? stale : error;
      });
    } else if ((await update()).count === 0) throw stale;
  };

  if (table === "shop") {
    const shop = data as Prisma.ShopSettingsCreateInput;
    await save(
      () => tx.shopSettings.create({ data: { ...shop, id: SHOP_ID } }),
      () =>
        tx.shopSettings.updateMany({
          where: { id: SHOP_ID, updatedAt },
          data: shop,
        }),
    );
  } else if (isSitePage(tab)) {
    const meta = data as Omit<Prisma.PageMetaCreateInput, "page">;
    await save(
      () => tx.pageMeta.create({ data: { ...meta, page: tab } }),
      () =>
        tx.pageMeta.updateMany({ where: { page: tab, updatedAt }, data: meta }),
    );
  }
}

/* ── A section of a page ─────────────────────────────────────────────────── */

async function saveSection(
  tx: Prisma.TransactionClient,
  record: RecordDef,
  { version, ...after }: Values,
  may: May,
  files: Files,
) {
  const { path: field, tab, key, fields } = record;
  if (!isSitePage(tab)) return;

  // Taking the row first also makes whoever is saving it at the same moment
  // wait, and then find that it has moved on.
  const page_key = { page: tab, key: key as SectionKey };
  const { count } = await tx.pageSection.updateMany({
    where: { ...page_key, updatedAt: new Date((version as string) || 0) },
    data: { updatedAt: new Date() },
  });
  if (count === 0) throw new Refused({ error: "stale", field });

  const row = await tx.pageSection.findUniqueOrThrow({
    where: { page_key },
    include: SECTION_INCLUDE,
  });
  // Through the same rules as what was sent, so that the two can be compared.
  const stored = {
    version,
    visible: row.visible,
    ...readFields(fields, withInputsByField(row)),
  };
  const before: Values =
    recordSchema(record, silent).safeParse(stored).data ?? stored;
  delete before.version;

  const lists = listsOf(fields);
  const names = lists.map((list) => list.name);
  if (!may.edit && !same(without(after, names), without(before, names))) {
    throw new Refused({ error: "notAllowed", field });
  }

  const job: Job = { field, sectionId: row.id, may, files };
  await placeImages(job, fields, after, before);
  const changes: Values = {};
  for (const list of lists) {
    changes[list.name] = await listChanges(
      job,
      list,
      after[list.name] as Row[],
      before[list.name] as Row[],
    );
  }
  await tx.pageSection.update({
    where: { id: row.id },
    data: { ...sectionColumns(row, after), ...changes },
  });
}

/** Turns the rows there are into the rows that were sent. */
async function listChanges(job: Job, list: ListDef, rows: Row[], old: Row[]) {
  const { may, field, files } = job;
  const known = new Map(old.map((item) => [item.id, item]));
  const kept = rows.filter((item) => item.id);
  const keptIds = new Set(kept.map((item) => item.id));
  // Deleted in the meantime, another section's, or the same one twice.
  if (keptIds.size < kept.length || kept.some((item) => !known.has(item.id))) {
    throw new Refused({ error: "stale", field });
  }

  const gone = old.filter((item) => !keptIds.has(item.id));
  const added = rows.length - kept.length;
  // Taking a row away or adding one at the end moves nothing. The rest does.
  const edited =
    kept.some((item) => !same(item, known.get(item.id))) ||
    !same(
      rows.map((item) => item.id),
      [
        ...old.filter((item) => keptIds.has(item.id)).map((item) => item.id),
        ...Array(added),
      ],
    );
  if (!edited && gone.length === 0 && added === 0) return undefined;
  if (
    (edited && !may.edit) ||
    (gone.length > 0 && !may.delete) ||
    (added > 0 && !may.write)
  ) {
    throw new Refused({ error: "notAllowed", field });
  }

  for (const item of gone) {
    for (const { name } of imagesOf(list.fields)) {
      const photo = get(item, name) as Photo | null;
      if (photo) files.dropped.push(photo.src);
    }
  }
  for (const item of rows) {
    await placeImages(job, list.fields, item, known.get(item.id));
  }
  const numbered = rows.map((item, sortOrder) => ({ ...item, sortOrder }));
  return {
    deleteMany: { id: { in: gone.map((item) => item.id) } },
    update: numbered
      .filter((item) => item.id)
      .map(({ id, ...data }) => ({ where: { id }, data })),
    create: numbered.filter((item) => !item.id),
  };
}

/** Everything but the lists, as Prisma wants to hear it. */
function sectionColumns(
  row: SectionRow,
  values: Values,
): Prisma.PageSectionUpdateInput {
  const { visible, hero, story, inputs, buttons = [], revisedOn } = values;
  const copy = Object.entries(values).filter(([name]) =>
    /^(?:badge|title|subtitle)(?:En|Ar)$/.test(name),
  );

  return {
    visible: visible as boolean,
    ...Object.fromEntries(copy.map(([name, text]) => [name, text || null])),
    ...(revisedOn !== undefined && { revisedOn: revisedOn as Date | null }),
    ...(hero !== undefined && {
      hero: {
        upsert: {
          create: hero as Prisma.PageHeroCreateWithoutSectionInput,
          update: hero as Prisma.PageHeroUpdateWithoutSectionInput,
        },
      },
    }),
    ...(story !== undefined && {
      story: {
        upsert: {
          create: story as Prisma.PageStoryCreateWithoutSectionInput,
          update: story as Prisma.PageStoryUpdateWithoutSectionInput,
        },
      },
    }),
    ...(inputs !== undefined && {
      inputs: {
        upsert: Object.entries(
          inputs as Record<
            InputField,
            { placeholderEn: string; placeholderAr: string }
          >,
        ).map(([field, words]) => ({
          where: {
            sectionId_field: { sectionId: row.id, field: field as InputField },
          },
          create: { field: field as InputField, ...words },
          update: words,
        })),
      },
    }),
    buttons: {
      upsert: (buttons as Prisma.PageButtonCreateWithoutSectionInput[]).map(
        (button, sortOrder) => ({
          where: { id: row.buttons[sortOrder]?.id ?? 0 },
          create: { ...button, sortOrder },
          update: button,
        }),
      ),
    },
  };
}

/* ── Pictures ────────────────────────────────────────────────────────────── */

const imagesOf = (fields: FieldDef[]) =>
  inputsOf(fields).filter((field) => field.kind === "image");

/**
 * Replaces each picture in `values` by its address, moving a new one into the
 * section's folder. One that is not new has to be the one that was there: an
 * address is never taken from the browser.
 */
async function placeImages(
  { field, sectionId, files }: Job,
  fields: FieldDef[],
  values: Values,
  before: Values | undefined,
) {
  for (const { name } of imagesOf(fields)) {
    const photo = get(values, name) as Photo;
    const old = get(before, name) as Photo | null | undefined;
    if (photo.upload) {
      const [address] = await claimUploads("pages", sectionId, [photo.upload]);
      files.added.push(address);
      files.used.push(photo.upload);
      if (old) files.dropped.push(old.src);
      set(values, name, address);
    } else if (photo.src === old?.src) {
      set(values, name, photo.src);
    } else {
      throw new Refused({ error: "stale", field });
    }
  }
}
