"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { identityTaken } from "@/lib/auth/identity";
import { hashPassword } from "@/lib/auth/password";
import { RESOURCES, type Permissions } from "@/lib/auth/permissions";
import { adminAllowed, requireOwner } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { userSchema, type UserValues } from "@/lib/schemas/admin";
import { silent, type Result } from "./result";

/**
 * Managing staff. Owner only, and only ever on staff: each query carries
 * `role: "staff"`, so the owner's account cannot be suspended, deleted or
 * taken over from here — that one is edited in settings.
 */
const staff = (id: unknown) => ({
  id: z.int().positive().catch(0).parse(id),
  role: "staff" as const,
});

/** Parts with nothing ticked get no row. */
const permissionRows = (permissions: Permissions) =>
  RESOURCES.flatMap((resource) => {
    const { read, write, edit, delete: remove } = permissions[resource];
    const any = read || write || edit || remove;
    return any
      ? // Adding, editing and deleting all need to open the page first.
        [
          {
            resource,
            canRead: true,
            canWrite: write,
            canEdit: edit,
            canDelete: remove,
          },
        ]
      : [];
  });

/**
 * The branches picked, keeping only those that still exist. With "every
 * branch" on, none are stored: the switch covers branches opened later too.
 */
async function branchRows(allBranches: boolean, ids: number[]) {
  if (allBranches || ids.length === 0) return [];
  const found = await prisma.branch.findMany({
    where: { id: { in: [...new Set(ids)] } },
    select: { id: true },
  });
  return found.map(({ id }) => ({ branchId: id }));
}

/** Why a form's answer can be refused once it reaches the server. */
function failure(error: z.ZodError): Result {
  const field = error.issues[0]?.path[0];
  return field === "branchIds"
    ? { error: "branchRequired", field: "branchIds" }
    : { error: "invalid" };
}

export async function createUser(values: UserValues): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = userSchema(silent, true).safeParse(values);
  if (!parsed.success) return failure(parsed.error);
  const { password, permissions, email, branchIds, allBranches, ...person } =
    parsed.data;

  const taken = await identityTaken(parsed.data);
  if (taken) return taken;
  const branches = await branchRows(allBranches, branchIds);
  if (!allBranches && branchIds.length > 0 && branches.length === 0) {
    return { error: "branchGone", field: "branchIds" };
  }

  await prisma.user.create({
    data: {
      ...person,
      email: email || null,
      allBranches,
      passwordHash: await hashPassword(password),
      permissions: { create: permissionRows(permissions) },
      branches: { create: branches },
    },
  });
  return {};
}

export async function updateUser(
  id: number,
  values: UserValues,
): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const parsed = userSchema(silent, false).safeParse(values);
  if (!parsed.success) return failure(parsed.error);
  const { password, permissions, email, branchIds, allBranches, ...person } =
    parsed.data;

  const where = staff(id);
  if (!(await prisma.user.count({ where }))) return { error: "notFound" };
  const taken = await identityTaken(parsed.data, where.id);
  if (taken) return taken;
  const branches = await branchRows(allBranches, branchIds);
  if (!allBranches && branchIds.length > 0 && branches.length === 0) {
    return { error: "branchGone", field: "branchIds" };
  }

  await prisma.user.update({
    where,
    data: {
      ...person,
      email: email || null,
      allBranches,
      permissions: { deleteMany: {}, create: permissionRows(permissions) },
      // Like permissions, read on every request: no sign-out needed.
      branches: { deleteMany: {}, create: branches },
      ...(password && { passwordHash: await hashPassword(password) }),
      // New permissions need no sign-out: they are read on every request.
      ...((password || !person.active) && { sessions: { deleteMany: {} } }),
    },
  });
  return {};
}

/** Suspending signs the person out of everything at once. */
export async function setUserActive(
  id: number,
  active: boolean,
): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const where = staff(id);
  const { count } = await prisma.user.updateMany({
    where,
    data: { active: active === true },
  });
  if (!count) return { error: "notFound" };
  if (active !== true) {
    await prisma.session.deleteMany({ where: { userId: where.id } });
  }
  refresh();
  return {};
}

export async function deleteUser(id: number): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const { count } = await prisma.user.deleteMany({ where: staff(id) });
  if (!count) return { error: "notFound" };
  refresh();
  return {};
}

/** For someone who lost their phone and their recovery codes. */
export async function resetUserTwoFactor(id: number): Promise<Result> {
  await requireOwner();
  if (!(await adminAllowed())) return { error: "throttled" };
  const where = staff(id);
  const { count } = await prisma.user.updateMany({
    where,
    data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null },
  });
  if (!count) return { error: "notFound" };
  await prisma.recoveryCode.deleteMany({ where: { userId: where.id } });
  refresh();
  return {};
}
