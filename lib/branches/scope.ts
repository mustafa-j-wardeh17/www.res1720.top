/**
 * Which branches' orders someone works on. Shared by the server, where it
 * decides what each query may return, and the browser, where it only decides
 * which filters and columns are drawn.
 *
 * Two questions, answered separately: the permissions say WHAT someone may do
 * (read orders, edit customers…), the branch scope says WHERE.
 */

export interface BranchScope {
  /** The owner, and staff given every branch, including ones opened later. */
  all: boolean;
  /** With `all` off: the branches given to them. Empty = none. */
  ids: number[];
}

export const EVERY_BRANCH: BranchScope = { all: true, ids: [] };

export function inScope(scope: BranchScope, branchId: number | null): boolean {
  if (scope.all) return true;
  return branchId !== null && scope.ids.includes(branchId);
}

/**
 * The branches someone can see, out of a list. With `all`, every one of them;
 * otherwise only theirs, in the list's own order.
 */
export function visibleBranches<T extends { id: number }>(
  scope: BranchScope,
  branches: T[],
): T[] {
  return scope.all
    ? branches
    : branches.filter((branch) => scope.ids.includes(branch.id));
}
