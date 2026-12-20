import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { BranchScope } from "./scope";

/**
 * The orders someone may see, as a query condition — and, inside that, one
 * branch they picked in a filter. A branch outside their scope is ignored: the
 * address bar is typed in by people too.
 *
 * Every console query that reads orders goes through this.
 */
export function orderScopeWhere(
  scope: BranchScope,
  branch: number | null = null,
): Prisma.OrderWhereInput {
  if (scope.all) return branch ? { branchId: branch } : {};
  if (branch && scope.ids.includes(branch)) return { branchId: branch };
  // `in: []` matches nothing: someone with no branch sees no orders.
  return { branchId: { in: scope.ids } };
}

/** The same, in raw SQL, for the queries written by hand. `o` is `orders`. */
export function orderScopeSql(
  sql: typeof Prisma.sql,
  join: typeof Prisma.join,
  scope: BranchScope,
): Prisma.Sql | null {
  if (scope.all) return null;
  if (scope.ids.length === 0) return sql`FALSE`;
  return sql`o.branch_id IN (${join(scope.ids)})`;
}
