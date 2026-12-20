import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { UserRole } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import type { Bilingual } from "@/lib/types";
import { COOKIE_OPTIONS, SESSION_COOKIE } from "./cookies";
import { randomToken, sha256 } from "./crypto";
import {
  isAllowed,
  permissionsFrom,
  type Action,
  type Permissions,
  type Resource,
} from "./permissions";
import { hit, type PolicyName } from "@/lib/rate-limit";
import type { BranchScope } from "@/lib/branches/scope";
import { requestOrigin } from "./request";
import { DAY } from "./throttle";

/**
 * Sessions, and the checks every page and action of the console goes through.
 *
 * A session is a row in the database; the cookie only holds the key to it. So
 * nothing is trusted from the browser, and a change by the owner — suspending
 * someone, taking a permission away — holds from that person's next click.
 */

const REMEMBERED_FOR = 30 * DAY;
/** Without "keep me signed in": until the browser closes, or one long shift. */
const SHIFT = DAY / 2;
const TOUCH_EVERY = 5 * 60_000;

/** What the console knows about the person using it. Safe to send to them. */
export interface CurrentUser {
  id: number;
  sessionId: number;
  username: string;
  name: Bilingual;
  role: UserRole;
  permissions: Permissions;
  /** Which branches' orders they work on. The owner: all of them. */
  branches: BranchScope;
}

export async function createSession(userId: number, remember: boolean) {
  const token = randomToken();
  const now = new Date();
  const lifetime = remember ? REMEMBERED_FOR : SHIFT;
  const { ip, userAgent } = await requestOrigin();

  await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      ip,
      userAgent,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: new Date(now.getTime() + lifetime),
    },
  });
  await prisma.user.update({
    where: { id: userId },
    data: { lastLoginAt: now },
  });

  (await cookies()).set(SESSION_COOKIE, token, {
    ...COOKIE_OPTIONS,
    ...(remember && { maxAge: lifetime / 1000 }),
  });

  // Someone just signed in: a good moment to sweep out what has expired.
  after(async () => {
    const expired = { where: { expiresAt: { lt: now } } };
    await prisma.session.deleteMany(expired);
    await prisma.authChallenge.deleteMany(expired);
    await prisma.authAttempt.deleteMany({
      where: { createdAt: { lt: new Date(now.getTime() - DAY) } },
    });
  });
}

/** Signs this browser out. */
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }
  jar.delete({ name: SESSION_COOKIE, ...COOKIE_OPTIONS });
}

/** Whoever is signed in, or null. One query per request, however often asked. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    select: {
      id: true,
      expiresAt: true,
      lastSeenAt: true,
      user: {
        select: {
          id: true,
          username: true,
          nameEn: true,
          nameAr: true,
          role: true,
          active: true,
          permissions: true,
          allBranches: true,
          branches: { select: { branchId: true } },
        },
      },
    },
  });
  const now = new Date();
  if (!session || session.expiresAt <= now || !session.user.active) return null;

  if (now.getTime() - session.lastSeenAt.getTime() > TOUCH_EVERY) {
    after(() =>
      // updateMany: the session may have been ended in the meantime.
      prisma.session.updateMany({
        where: { id: session.id },
        data: { lastSeenAt: now },
      }),
    );
  }

  const { user } = session;
  return {
    id: user.id,
    sessionId: session.id,
    username: user.username,
    name: { en: user.nameEn, ar: user.nameAr },
    role: user.role,
    permissions: toPermissions(user.permissions),
    branches:
      user.role === "owner" || user.allBranches
        ? { all: true, ids: [] }
        : { all: false, ids: user.branches.map((row) => row.branchId) },
  };
});

/** Database rows → the shape the rest of the app uses. */
export function toPermissions(
  rows: {
    resource: Resource;
    canRead: boolean;
    canWrite: boolean;
    canEdit: boolean;
    canDelete: boolean;
  }[],
): Permissions {
  const column = {
    read: "canRead",
    write: "canWrite",
    edit: "canEdit",
    delete: "canDelete",
  } as const;
  return permissionsFrom(
    (resource, action) =>
      rows.find((row) => row.resource === resource)?.[column[action]] ?? false,
  );
}

/* ── Guards ──────────────────────────────────────────────────────────────────
   First line of every console page and of every action that reads or changes
   something. Each one leaves the page when the answer is no, so what comes
   after it can only run for someone who is allowed to be there. */

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  return user ?? redirect({ href: "/auth/login", locale: await getLocale() });
}

export async function requirePermission(
  resource: Resource,
  action: Action,
): Promise<CurrentUser> {
  const user = await requireUser();
  return isAllowed(user, resource, action) ? user : denied();
}

export async function requireOwner(): Promise<CurrentUser> {
  const user = await requireUser();
  return user.role === "owner" ? user : denied();
}

/**
 * The console's write throttle, per signed-in person (lib/rate-limit.ts).
 * Every action that changes something calls it straight after its guard:
 *
 *   await requirePermission("products", "edit");
 *   if (!(await adminAllowed())) return { error: "throttled" };
 */
export async function adminAllowed(policy: PolicyName = "adminWrite") {
  const user = await getCurrentUser();
  return hit(policy, `user:${user?.id ?? "anonymous"}`).ok;
}

async function denied(): Promise<never> {
  return redirect({
    href: "/dashboard/no-access",
    locale: await getLocale(),
  });
}
