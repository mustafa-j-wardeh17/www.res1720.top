"use server";

import { updateTag as clearTag } from "next/cache";
import { forgetHot } from "@/lib/hot-cache";

/** Clears the tag and this process's few-second copies (lib/hot-cache.ts). */
function updateTag(tag: string) {
  clearTag(tag);
  forgetHot();
}
import { z } from "zod";
import { adminAllowed, requirePermission } from "@/lib/auth/session";
import { MENU_TAG } from "@/lib/data/menu";
import { PublishStatus } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import {
  categorySchema,
  type CategoryParsed,
  type CategoryValues,
} from "@/lib/schemas/catalogue";
import {
  claimUploads,
  deleteUploadFolder,
  deleteUploads,
  forgetStagedUploads,
} from "@/lib/uploads";
import { BROKEN_LINK, DUPLICATE, refusal, SLUG_TAKEN } from "./refusal";
import { silent, type Result } from "./result";

const idField = z.int().positive();

const columns = (values: CategoryParsed) => ({
  nameEn: values.nameEn,
  nameAr: values.nameAr,
  slug: values.slug,
  descriptionEn: values.descEn || null,
  descriptionAr: values.descAr || null,
  status: values.status,
  sortOrder: values.order,
});

export async function createCategory(values: CategoryValues): Promise<Result> {
  await requirePermission("categories", "write");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = categorySchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  const uploads = parsed.data.image?.upload ? [parsed.data.image.upload] : [];

  let id = 0;
  try {
    await prisma.$transaction(async (tx) => {
      // The row first: its id names the folder.
      ({ id } = await tx.menuCategory.create({ data: columns(parsed.data) }));
      const [image] = await claimUploads("categories", id, uploads);
      if (image) {
        await tx.menuCategory.update({ where: { id }, data: { image } });
      }
    });
  } catch (error) {
    if (id) await deleteUploadFolder("categories", id);
    return refusal(error, { [DUPLICATE]: SLUG_TAKEN });
  }

  await forgetStagedUploads(uploads);
  updateTag(MENU_TAG);
  return {};
}

export async function updateCategory(
  id: number,
  values: CategoryValues,
): Promise<Result> {
  await requirePermission("categories", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = categorySchema(silent).safeParse(values);
  if (!parsed.success || !idField.safeParse(id).success) {
    return { error: "invalid" };
  }
  const { image } = parsed.data;
  const uploads = image?.upload ? [image.upload] : [];

  const before = await prisma.menuCategory.findUnique({
    where: { id },
    select: { image: true },
  });
  if (!before) return { error: "stale" };

  // Replaced, removed, or left alone.
  const changed = uploads.length > 0 || !image;
  let added: string[] = [];
  try {
    added = await claimUploads("categories", id, uploads);
    await prisma.menuCategory.update({
      where: { id },
      data: {
        ...columns(parsed.data),
        ...(changed && { image: added[0] ?? null }),
      },
    });
  } catch (error) {
    await deleteUploads(added);
    return refusal(error, { [DUPLICATE]: SLUG_TAKEN });
  }

  if (changed && before.image) await deleteUploads([before.image]);
  await forgetStagedUploads(uploads);
  updateTag(MENU_TAG);
  return {};
}

export async function setCategoryStatus(
  id: number,
  status: PublishStatus,
): Promise<Result> {
  await requirePermission("categories", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = z
    .object({ id: idField, status: z.enum(PublishStatus) })
    .safeParse({ id, status });
  if (!parsed.success) return { error: "invalid" };
  try {
    await prisma.menuCategory.update({
      where: { id },
      data: { status: parsed.data.status },
    });
  } catch (error) {
    return refusal(error);
  }
  updateTag(MENU_TAG);
  return {};
}

/** Only an empty one: the database refuses while products still point at it. */
export async function deleteCategory(id: number): Promise<Result> {
  await requirePermission("categories", "delete");
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!idField.safeParse(id).success) return { error: "invalid" };
  try {
    await prisma.menuCategory.delete({ where: { id } });
  } catch (error) {
    return refusal(error, { [BROKEN_LINK]: { error: "categoryInUse" } });
  }
  await deleteUploadFolder("categories", id);
  updateTag(MENU_TAG);
  return {};
}
