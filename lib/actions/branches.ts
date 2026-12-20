"use server";

import { updateTag } from "next/cache";
import { adminAllowed, requireOwner } from "@/lib/auth/session";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { branchSchema, type BranchValues } from "@/lib/schemas/branch";
import { slugify } from "@/lib/utils";
import { forgetHot } from "@/lib/hot-cache";
import { PAGE_SETTINGS_TAG } from "@/lib/data/shop";
import { silent, type Result } from "./result";

/**
 * Branches → open, edit, reorder, close and delete. The owner's alone: a branch
 * decides where orders go and who sees them.
 */

/**
 * The pages that show branches and the footer's hours are cached: a change
 * shows on the next visit, not five minutes later.
 */
function changed() {
  updateTag(PAGE_SETTINGS_TAG);
  forgetHot();
}

const coordinate = (value: number) => new Prisma.Decimal(value.toFixed(6));

/** `hebron-center`, or `hebron-center-2` when that one is taken. */
async function freeSlug(name: string, ownId: number | null): Promise<string> {
  const base = slugify(name).slice(0, 50) || "branch";
  for (let n = 1; n < 100; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const clash = await prisma.branch.findFirst({
      where: { slug, ...(ownId && { id: { not: ownId } }) },
      select: { id: true },
    });
    if (!clash) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function saveBranch(
  input: BranchValues,
): Promise<Result<{ id: number }>> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  // The form's own rules, once more: what reaches here is not to be trusted.
  const parsed = branchSchema(silent).safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { error: "invalid", ...(typeof field === "string" && { field }) };
  }
  const { id, location, ...rest } = parsed.data;

  // Two branches with one name would be two cards customers cannot tell apart.
  const twin = await prisma.branch.findFirst({
    where: {
      OR: [{ nameEn: rest.nameEn }, { nameAr: rest.nameAr }],
      ...(id && { id: { not: id } }),
    },
    select: { nameEn: true },
  });
  if (twin) {
    return {
      error: "branchNameTaken",
      field: twin.nameEn === rest.nameEn ? "nameEn" : "nameAr",
    };
  }

  const data = {
    ...rest,
    latitude: coordinate(location.lat),
    longitude: coordinate(location.lng),
  };

  if (id) {
    const current = await prisma.branch.findUnique({
      where: { id },
      select: { nameEn: true, slug: true },
    });
    if (!current) return { error: "stale" };
    // The slug follows the English name, so links read well after a rename.
    const slug =
      current.nameEn === rest.nameEn
        ? current.slug
        : await freeSlug(rest.nameEn, id);
    await prisma.branch.update({ where: { id }, data: { ...data, slug } });
    changed();
    return { id };
  }

  const last = await prisma.branch.aggregate({ _max: { sortOrder: true } });
  const created = await prisma.branch.create({
    data: {
      ...data,
      slug: await freeSlug(rest.nameEn, null),
      sortOrder: (last._max.sortOrder ?? 0) + 1,
    },
    select: { id: true },
  });
  changed();
  return { id: created.id };
}

/** Open or close a branch from the list, without opening its form. */
export async function setBranchActive(
  id: number,
  active: boolean,
): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!Number.isInteger(id)) return { error: "invalid" };
  const updated = await prisma.branch.updateMany({
    where: { id },
    data: { active: active === true },
  });
  changed();
  return updated.count ? {} : { error: "stale" };
}

/**
 * Only a branch that never had an order: the orders' history must keep saying
 * which kitchen cooked them. Others are closed instead. Its delivery areas go
 * back to "nearest branch", and its staff simply lose it.
 */
export async function deleteBranch(id: number): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!Number.isInteger(id)) return { error: "invalid" };
  if (await prisma.order.count({ where: { branchId: id } })) {
    return { error: "branchInUse" };
  }
  try {
    const removed = await prisma.branch.deleteMany({ where: { id } });
    changed();
    return removed.count ? {} : { error: "stale" };
  } catch (error) {
    // An order arrived for it a moment ago.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2003" || error.code === "P2014")
    ) {
      return { error: "branchInUse" };
    }
    throw error;
  }
}

export async function orderBranches(ids: number[]): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!Array.isArray(ids) || ids.length > 200 || !ids.every(Number.isInteger)) {
    return { error: "invalid" };
  }
  await prisma.$transaction(
    ids.map((id, sortOrder) =>
      prisma.branch.updateMany({ where: { id }, data: { sortOrder } }),
    ),
  );
  changed();
  return {};
}
