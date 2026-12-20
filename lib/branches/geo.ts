/**
 * Distances between a customer and the shop's branches. Shared by the checkout
 * page, which sorts the branches nearest first, and the server, which picks
 * the nearest one itself when nothing else decides.
 *
 * Straight-line distance, not driving distance: good enough to tell which
 * kitchen is closer, and it needs no map service.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Metres between two points (haversine). */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The branch closest to `from`, among those that have a location. Null when
 * there is no point to measure from, or no branch with a location.
 */
export function nearest<T extends { location: LatLng | null }>(
  branches: T[],
  from: LatLng | null,
): T | null {
  if (!from) return null;
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const branch of branches) {
    if (!branch.location) continue;
    const d = distanceM(from, branch.location);
    if (d < bestDistance) {
      best = branch;
      bestDistance = d;
    }
  }
  return best;
}

/** Branches nearest first; those without a location keep their order, last. */
export function byDistance<T extends { location: LatLng | null }>(
  branches: T[],
  from: LatLng | null,
): (T & { distance: number | null })[] {
  const measured = branches.map((branch) => ({
    ...branch,
    distance:
      from && branch.location ? distanceM(from, branch.location) : null,
  }));
  if (!from) return measured;
  return measured
    .map((branch, index) => ({ branch, index }))
    .sort((a, b) => {
      const da = a.branch.distance ?? Infinity;
      const db = b.branch.distance ?? Infinity;
      return da === db ? a.index - b.index : da - db;
    })
    .map(({ branch }) => branch);
}

/** Roughly Palestine and its neighbours, as the checkout's own check. */
export const inRegion = ({ lat, lng }: LatLng) =>
  lat >= 29 && lat <= 34 && lng >= 34 && lng <= 36.5;
