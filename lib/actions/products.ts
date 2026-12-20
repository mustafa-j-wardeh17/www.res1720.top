"use server";

import { updateTag as clearTag } from "next/cache";
import { forgetHot } from "@/lib/hot-cache";

/** Clears the tag and this process's few-second copies (lib/hot-cache.ts). */
function updateTag(tag: string) {
  clearTag(tag);
  forgetHot();
}
import { after } from "next/server";
import { announceProduct } from "@/lib/mailing";
import { z } from "zod";
import { adminAllowed, requirePermission } from "@/lib/auth/session";
import { MENU_TAG } from "@/lib/data/menu";
import { PublishStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import {
  productSchema,
  type ProductParsed,
  type ProductValues,
} from "@/lib/schemas/catalogue";
import {
  claimUploads,
  deleteUploadFolder,
  deleteUploads,
  forgetStagedUploads,
} from "@/lib/uploads";
import { BROKEN_LINK, DUPLICATE, refusal, SLUG_TAKEN } from "./refusal";
import { silent, type Failure, type Result } from "./result";

const idField = z.int().positive();

/**
 * What the database's refusals mean for this product. A product points at a
 * category and maybe a badge; when one of them was deleted by someone else
 * while the form was open, the answer names that one.
 */
async function meanings(
  values: ProductParsed,
): Promise<Record<string, Failure>> {
  const badgeGone =
    values.badge !== null &&
    !(await prisma.productBadge.count({ where: { id: values.badge } }));
  return {
    [DUPLICATE]: SLUG_TAKEN,
    [BROKEN_LINK]: badgeGone
      ? { error: "badgeGone", field: "badge" }
      : { error: "categoryGone", field: "category" },
  };
}

/* ── From the form to the tables ─────────────────────────────────────────── */

/**
 * Numbers a list in the order it arrived and leaves exactly one default in it,
 * whatever the browser sent: the first one marked, or else the first of all.
 */
function arranged<T extends { isDefault: boolean }>(rows: T[]) {
  const chosen = Math.max(
    0,
    rows.findIndex((row) => row.isDefault),
  );
  return rows.map((row, sortOrder) => ({
    ...row,
    sortOrder,
    isDefault: sortOrder === chosen,
  }));
}

const columns = (values: ProductParsed) => ({
  nameEn: values.nameEn,
  nameAr: values.nameAr,
  slug: values.slug,
  descriptionEn: values.descEn || null,
  descriptionAr: values.descAr || null,
  categoryId: values.category,
  price: values.price,
  badgeId: values.badge,
  status: values.status,
});

const uploadsIn = (values: ProductParsed) =>
  values.images.flatMap((image) => image.upload ?? []);

/** `paths` are the new photos' addresses, in the order they were listed. */
function imageRows(images: ProductParsed["images"], paths: string[]) {
  const next = paths.values();
  return arranged(images).map(({ src, upload, isDefault, sortOrder }) => ({
    path: upload ? next.next().value! : src,
    isDefault,
    sortOrder,
  }));
}

type Group = ProductParsed["optionGroups"][number];
type Option = Group["options"][number];

const optionColumns = ({
  nameEn,
  nameAr,
  priceDelta,
  isDefault,
  sortOrder,
}: Option & { sortOrder: number }) => ({
  nameEn,
  nameAr,
  priceDelta,
  isDefault,
  sortOrder,
});

const newGroup = (group: Group, sortOrder: number) => ({
  nameEn: group.nameEn,
  nameAr: group.nameAr,
  sortOrder,
  options: { create: arranged(group.options).map(optionColumns) },
});

const kept = (rows: { id: number | null }[]) =>
  rows.flatMap((row) => row.id ?? []);

/**
 * Changes the option groups into the submitted ones, keeping every row that is
 * still there: its id is in the bags of customers who have not ordered yet.
 */
const groupChanges = (groups: Group[]) => ({
  deleteMany: { id: { notIn: kept(groups) } },
  update: groups.flatMap((group, sortOrder) => {
    if (!group.id) return [];
    const options = arranged(group.options);
    return {
      where: { id: group.id },
      data: {
        nameEn: group.nameEn,
        nameAr: group.nameAr,
        sortOrder,
        options: {
          deleteMany: { id: { notIn: kept(options) } },
          update: options.flatMap((option) =>
            option.id
              ? { where: { id: option.id }, data: optionColumns(option) }
              : [],
          ),
          create: options.filter((option) => !option.id).map(optionColumns),
        },
      },
    };
  }),
  create: groups.flatMap((group, sortOrder) =>
    group.id ? [] : newGroup(group, sortOrder),
  ),
});

/**
 * Emails the mailing list about a product the first time it goes live. After
 * the answer, so the form never waits on it; lib/mailing.ts makes sure it
 * happens once.
 */
const announceLater = (id: number) =>
  after(() =>
    announceProduct(id).catch((error) =>
      console.error(`Announcing product ${id} failed:`, error),
    ),
  );

/* ── Actions ─────────────────────────────────────────────────────────────── */

export async function createProduct(values: ProductValues): Promise<Result> {
  await requirePermission("products", "write");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = productSchema(silent).safeParse(values);
  // Nothing new can list a photo that is already saved: it is another's.
  if (!parsed.success || parsed.data.images.some((image) => !image.upload)) {
    return { error: "invalid" };
  }
  const uploads = uploadsIn(parsed.data);

  let id = 0;
  try {
    await prisma.$transaction(async (tx) => {
      // The row first: its id names the folder.
      ({ id } = await tx.menuItem.create({
        data: {
          ...columns(parsed.data),
          optionGroups: { create: parsed.data.optionGroups.map(newGroup) },
        },
      }));
      const paths = await claimUploads("products", id, uploads);
      await tx.menuItemImage.createMany({
        data: imageRows(parsed.data.images, paths).map((row) => ({
          ...row,
          menuItemId: id,
        })),
      });
    });
  } catch (error) {
    if (id) await deleteUploadFolder("products", id);
    return refusal(error, await meanings(parsed.data));
  }

  await forgetStagedUploads(uploads);
  updateTag(MENU_TAG);
  if (parsed.data.status === "live") announceLater(id);
  return {};
}

export async function updateProduct(
  id: number,
  values: ProductValues,
): Promise<Result> {
  await requirePermission("products", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = productSchema(silent).safeParse(values);
  if (!parsed.success || !idField.safeParse(id).success) {
    return { error: "invalid" };
  }
  const uploads = uploadsIn(parsed.data);

  const before = (
    await prisma.menuItemImage.findMany({
      where: { menuItemId: id },
      select: { path: true },
    })
  ).map((image) => image.path);
  // A saved photo has to be one of this product's: not another's, and not one
  // that somebody removed since the form was opened.
  const still = parsed.data.images.flatMap((image) =>
    image.upload ? [] : image.src,
  );
  if (still.some((path) => !before.includes(path))) return { error: "stale" };

  let added: string[] = [];
  try {
    added = await claimUploads("products", id, uploads);
    await prisma.menuItem.update({
      where: { id },
      data: {
        ...columns(parsed.data),
        images: {
          deleteMany: {},
          create: imageRows(parsed.data.images, added),
        },
        optionGroups: groupChanges(parsed.data.optionGroups),
      },
    });
  } catch (error) {
    await deleteUploads(added);
    return refusal(error, await meanings(parsed.data));
  }

  await deleteUploads(before.filter((path) => !still.includes(path)));
  await forgetStagedUploads(uploads);
  updateTag(MENU_TAG);
  if (parsed.data.status === "live") announceLater(id);
  return {};
}

export async function setProductStatus(
  id: number,
  status: PublishStatus,
): Promise<Result> {
  await requirePermission("products", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = z
    .object({ id: idField, status: z.enum(PublishStatus) })
    .safeParse({ id, status });
  if (!parsed.success) return { error: "invalid" };

  // The same rule as the form's: nothing goes on the menu without a photo.
  if (
    parsed.data.status === "live" &&
    !(await prisma.menuItemImage.count({ where: { menuItemId: id } }))
  ) {
    return { error: "photoNeeded" };
  }
  try {
    await prisma.menuItem.update({
      where: { id },
      data: { status: parsed.data.status },
    });
  } catch (error) {
    return refusal(error);
  }
  updateTag(MENU_TAG);
  if (parsed.data.status === "live") announceLater(id);
  return {};
}

/** Its photos and options go with it, in the database and on disk. */
export async function deleteProduct(id: number): Promise<Result> {
  await requirePermission("products", "delete");
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!idField.safeParse(id).success) return { error: "invalid" };
  try {
    await prisma.menuItem.delete({ where: { id } });
  } catch (error) {
    return refusal(error);
  }
  await deleteUploadFolder("products", id);
  updateTag(MENU_TAG);
  return {};
}
