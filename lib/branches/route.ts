import { nearest, type LatLng } from "./geo";

/**
 * Which branch cooks an order. One function for the checkout page, which
 * shows the customer where their order is going, and for the server, which
 * decides for real — so the two can never disagree.
 *
 *   Delivery: the branch the customer picked among those that deliver — the
 *     checkout picks the nearest one to their pin for them. Without a pick,
 *     the one nearest their pin; without a pin, the area's own default
 *     branch; else the first that delivers.
 *   Pickup:   the branch the customer picked. With only one, that one.
 */

export interface RoutableBranch {
  id: number;
  location: LatLng | null;
  delivery: boolean;
  pickup: boolean;
}

export interface RoutableArea {
  id: number;
  /** The default branch, for customers who share no location. */
  branchId: number | null;
}

export function deliveringBranches<T extends RoutableBranch>(branches: T[]) {
  return branches.filter((branch) => branch.delivery);
}

export function pickupBranches<T extends RoutableBranch>(branches: T[]) {
  return branches.filter((branch) => branch.pickup);
}

/**
 * The delivery areas a customer can choose: every area, while at least one
 * branch delivers — the nearest of them takes the order.
 */
export function servedAreas<A extends RoutableArea>(
  areas: A[],
  branches: RoutableBranch[],
): A[] {
  return deliveringBranches(branches).length > 0 ? areas : [];
}

export function routeOrder<T extends RoutableBranch>(
  branches: T[],
  order: {
    type: "delivery" | "pickup";
    /** The delivery area's default branch, if it has one. */
    areaBranchId: number | null;
    /** What the customer picked, if anything. */
    chosenId: number | null;
    /** The customer's pin, if they shared it. */
    location: LatLng | null;
  },
): T | null {
  if (order.type === "delivery") {
    const able = deliveringBranches(branches);
    return (
      able.find((branch) => branch.id === order.chosenId) ??
      nearest(able, order.location) ??
      able.find((branch) => branch.id === order.areaBranchId) ??
      able[0] ??
      null
    );
  }
  const able = pickupBranches(branches);
  return (
    able.find((branch) => branch.id === order.chosenId) ??
    (able.length === 1 ? able[0] : null)
  );
}
