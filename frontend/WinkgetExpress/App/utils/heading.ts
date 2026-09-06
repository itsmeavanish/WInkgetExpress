/**
 * Heading / bearing math for Mapbox map markers (Captain App).
 *
 * Pure / deterministic. Heading interpolation takes the SHORTEST angular path,
 * correctly crossing the 0/360 boundary (e.g. 350 -> 10 rotates +20, not -340).
 */

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function normalizeHeading(deg: number | null | undefined): number | null {
  if (deg == null || Number.isNaN(deg)) return null;
  return ((Number(deg) % 360) + 360) % 360;
}

/** Signed shortest angular diff from `from` to `to`, degrees, in (-180, 180]. */
export function shortestAngleDiff(from: number | null, to: number | null): number {
  const f = normalizeHeading(from);
  const t = normalizeHeading(to);
  if (f == null || t == null) return 0;
  return (((t - f) % 360) + 540) % 360 - 180;
}

/** Interpolate heading from -> to along the shortest path by t in [0,1]. */
export function interpolateHeading(from: number | null, to: number | null, t: number): number | null {
  const f = normalizeHeading(from);
  const tt = Math.min(1, Math.max(0, t));
  if (f == null) return normalizeHeading(to);
  const diff = shortestAngleDiff(f, to);
  return normalizeHeading(f + diff * tt);
}

/** Initial geodesic bearing (forward azimuth) A -> B, degrees [0,360), or null. */
export function bearingBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number | null {
  if ([lat1, lng1, lat2, lng2].some((v) => typeof v !== 'number' || Number.isNaN(v))) {
    return null;
  }
  if (lat1 === lat2 && lng1 === lng2) return null;
  const dLng = toRadians(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRadians(lat2));
  const x =
    Math.cos(toRadians(lat1)) * Math.sin(toRadians(lat2)) -
    Math.sin(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.cos(dLng);
  return normalizeHeading(toDegrees(Math.atan2(y, x)));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
