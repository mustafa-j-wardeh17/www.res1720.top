import { PermissionResource, UserRole } from "@/lib/generated/prisma/enums";

/**
 * Who may do what — the vocabulary, shared by the server and the browser.
 *
 * In the browser this only decides which buttons are drawn. The decision that
 * counts is made on the server, by `requirePermission()` in `session.ts`.
 *
 * To add a part of the console: a value in the `PermissionResource` enum of
 * schema.prisma, a migration, and its name under `admin.users.resources` in
 * both message files. The staff form and the checks pick it up from there.
 */
export const RESOURCES = Object.values(PermissionResource);
export type Resource = PermissionResource;

/** read: open it · write: add new · edit: change what exists · delete. */
export const ACTIONS = ["read", "write", "edit", "delete"] as const;
export type Action = (typeof ACTIONS)[number];

export type Grant = Record<Action, boolean>;
export type Permissions = Record<Resource, Grant>;

export function permissionsFrom(
  grant: (resource: Resource, action: Action) => boolean,
): Permissions {
  return Object.fromEntries(
    RESOURCES.map((resource) => [
      resource,
      Object.fromEntries(
        ACTIONS.map((action) => [action, grant(resource, action)]),
      ),
    ]),
  ) as Permissions;
}

/** The owner is never looked up in the table: there is nothing to revoke. */
export function isAllowed(
  user: { role: UserRole; permissions: Permissions },
  resource: Resource,
  action: Action,
): boolean {
  return user.role === "owner" || user.permissions[resource][action];
}

/**
 * Change one permission and keep the grant sensible: nobody can add, edit or
 * delete what they cannot open, so those bring `read` with them, and taking
 * `read` away takes the rest.
 */
export function withAction(grant: Grant, action: Action, on: boolean): Grant {
  if (action === "read" && !on) {
    return { read: false, write: false, edit: false, delete: false };
  }
  return { ...grant, [action]: on, ...(on && { read: true }) };
}
