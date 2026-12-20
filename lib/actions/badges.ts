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
import { BADGE_MENU } from "@/lib/badges";
import {
  BADGE_COUNT,
  badgeChoice,
  type BadgeChoice,
} from "@/lib/data/catalogue";
import { MENU_TAG } from "@/lib/data/menu";
import { prisma } from "@/lib/prisma";
import {
  badgeSchema,
  type BadgeParsed,
  type BadgeValues,
} from "@/lib/schemas/catalogue";
import { DUPLICATE, refusal, SLUG_TAKEN } from "./refusal";
import { silent, type Result } from "./result";

/**
 * Product badges, managed from the product form. They belong to the products
 * part of the console, so the products permissions govern them: adding one
 * needs "add", renaming or reordering "edit", deleting "delete".
 */

const idField = z.int().positive();
const MEANINGS = { [DUPLICATE]: SLUG_TAKEN };

type Saved = Result<{ badge: BadgeChoice }>;

/** An empty line is stored as nothing, so "not written" has one spelling. */
const columns = (v: BadgeParsed) => ({
  nameEn: v.nameEn,
  nameAr: v.nameAr,
  slug: v.slug,
  tone: v.tone,
  featured: v.featured,
  eyebrowEn: v.eyebrowEn || null,
  eyebrowAr: v.eyebrowAr || null,
  titleEn: v.titleEn || null,
  titleAr: v.titleAr || null,
  subtitleEn: v.subtitleEn || null,
  subtitleAr: v.subtitleAr || null,
  linkLabelEn: v.linkLabelEn || null,
  linkLabelAr: v.linkLabelAr || null,
  linkHref: v.linkHref || BADGE_MENU,
});

export async function createBadge(values: BadgeValues): Promise<Saved> {
  await requirePermission("products", "write");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = badgeSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };

  try {
    // Last in the list. Two made at the same moment may share a place, which
    // only means their order is decided by age.
    const { _max } = await prisma.productBadge.aggregate({
      _max: { sortOrder: true },
    });
    const row = await prisma.productBadge.create({
      data: { ...columns(parsed.data), sortOrder: (_max.sortOrder ?? -1) + 1 },
      include: BADGE_COUNT,
    });
    // Nothing wears it yet, so neither the menu nor the home page changed.
    return { badge: badgeChoice(row) };
  } catch (error) {
    return refusal(error, MEANINGS);
  }
}

export async function updateBadge(
  id: number,
  values: BadgeValues,
): Promise<Saved> {
  await requirePermission("products", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = badgeSchema(silent).safeParse(values);
  if (!parsed.success || !idField.safeParse(id).success) {
    return { error: "invalid" };
  }

  try {
    const row = await prisma.productBadge.update({
      where: { id },
      data: columns(parsed.data),
      include: BADGE_COUNT,
    });
    updateTag(MENU_TAG);
    return { badge: badgeChoice(row) };
  } catch (error) {
    // Deleted by someone else while this was open: "stale".
    return refusal(error, MEANINGS);
  }
}

/** Its products stay as they are, without a badge. */
export async function deleteBadge(id: number): Promise<Result> {
  await requirePermission("products", "delete");
  if (!(await adminAllowed())) return { error: "throttled" };
  if (!idField.safeParse(id).success) return { error: "invalid" };

  // Already gone is as good as gone: no reason to tell anyone off for it.
  const { count } = await prisma.productBadge.deleteMany({ where: { id } });
  if (count) updateTag(MENU_TAG);
  return {};
}

/** `ids` in their new order. Any that were deleted meanwhile are skipped. */
export async function reorderBadges(ids: number[]): Promise<Result> {
  await requirePermission("products", "edit");
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = z
    .array(idField)
    .max(500)
    .refine((list) => new Set(list).size === list.length)
    .safeParse(ids);
  if (!parsed.success) return { error: "invalid" };

  await prisma.$transaction(
    parsed.data.map((id, sortOrder) =>
      prisma.productBadge.updateMany({ where: { id }, data: { sortOrder } }),
    ),
  );
  updateTag(MENU_TAG);
  return {};
}
