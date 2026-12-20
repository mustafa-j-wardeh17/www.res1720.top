import "server-only";
import { prisma } from "@/lib/prisma";
import { permissionsFrom, type Permissions } from "@/lib/auth/permissions";
import { requireOwner, requireUser, toPermissions } from "@/lib/auth/session";
import type { UserRole } from "@/lib/generated/prisma/enums";
import type { Bilingual } from "@/lib/types";

/**
 * People and their devices, as the console shows them. Each reader checks who
 * is asking, and none of them returns a password hash or a two-factor secret.
 */

export interface StaffRow {
  id: number;
  username: string;
  name: Bilingual;
  role: UserRole;
  active: boolean;
  twoFactor: boolean;
  /** ISO date, or null before the first sign-in. */
  lastLoginAt: string | null;
  permissions: Permissions;
  /** Every branch, or the names of theirs. */
  branches: { all: boolean; names: Bilingual[] };
}

export async function getStaff(): Promise<StaffRow[]> {
  await requireOwner();
  const users = await prisma.user.findMany({
    // The enum is declared owner first, and MySQL sorts it in that order.
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    include: {
      permissions: true,
      branches: {
        orderBy: { branch: { sortOrder: "asc" } },
        select: { branch: { select: { nameEn: true, nameAr: true } } },
      },
    },
  });
  return users.map((user) => ({
    id: user.id,
    username: user.username,
    name: { en: user.nameEn, ar: user.nameAr },
    role: user.role,
    active: user.active,
    twoFactor: user.totpEnabledAt !== null,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    permissions:
      user.role === "owner"
        ? permissionsFrom(() => true)
        : toPermissions(user.permissions),
    branches: {
      all: user.role === "owner" || user.allBranches,
      names: user.branches.map(({ branch }) => ({
        en: branch.nameEn,
        ar: branch.nameAr,
      })),
    },
  }));
}

export interface StaffRecord {
  id: number;
  nameEn: string;
  nameAr: string;
  username: string;
  email: string;
  active: boolean;
  twoFactor: boolean;
  permissions: Permissions;
  allBranches: boolean;
  branchIds: number[];
}

/** One staff member for the edit form. The owner is not staff. */
export async function getStaffMember(id: number): Promise<StaffRecord | null> {
  await requireOwner();
  const user = await prisma.user.findUnique({
    where: { id, role: "staff" },
    include: { permissions: true, branches: { select: { branchId: true } } },
  });
  return (
    user && {
      id: user.id,
      nameEn: user.nameEn,
      nameAr: user.nameAr,
      username: user.username,
      email: user.email ?? "",
      active: user.active,
      twoFactor: user.totpEnabledAt !== null,
      permissions: toPermissions(user.permissions),
      allBranches: user.allBranches,
      branchIds: user.branches.map((row) => row.branchId),
    }
  );
}

export interface Device {
  id: number;
  userAgent: string;
  ip: string;
  lastSeenAt: string;
  current: boolean;
}

export interface OwnAccount {
  nameEn: string;
  nameAr: string;
  username: string;
  email: string;
  /** Null while two-factor is off. */
  twoFactor: { since: string; recoveryCodesLeft: number } | null;
  devices: Device[];
}

/** Everything the settings page shows about the person looking at it. */
export async function getOwnAccount(): Promise<OwnAccount> {
  const { id, sessionId } = await requireUser();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id },
    include: {
      _count: { select: { recoveryCodes: true } },
      sessions: {
        where: { expiresAt: { gt: new Date() } },
        orderBy: { lastSeenAt: "desc" },
      },
    },
  });
  return {
    nameEn: user.nameEn,
    nameAr: user.nameAr,
    username: user.username,
    email: user.email ?? "",
    twoFactor: user.totpEnabledAt && {
      since: user.totpEnabledAt.toISOString(),
      recoveryCodesLeft: user._count.recoveryCodes,
    },
    devices: user.sessions.map((session) => ({
      id: session.id,
      userAgent: session.userAgent ?? "",
      ip: session.ip ?? "",
      lastSeenAt: session.lastSeenAt.toISOString(),
      current: session.id === sessionId,
    })),
  };
}
