/**
 * Heading / bearing math for Mapbox map markers.
 *
 * All functions are pure and have no platform dependencies, so the boundary
 * behaviour (359° -> 0°) is deterministic and unit-checkable.
 *
 * Phase 2 requirement: heading interpolation must take the SHORTEST angular
 * path, correctly crossing the 0°/360° boundary (e.g. 350° -> 10° must rotate
 * +20°, not -340°).
 */

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

export function toDegrees(rad) {
  return (rad * 180) / Math.PI;
}

/** Normalize any heading to [0, 360). */
export function normalizeHeading(deg) {
  if (deg == null || Number.isNaN(deg)) return null;
  return ((Number(deg) % 360) + 360) % 360;
}

/**
 * Signed shortest angular difference from `from` to `to`, in degrees, in the
 * half-open interval (-180, 180]. Positive = clockwise.
 *
 * Examples: (350, 10) -> +20 ; (10, 350) -> -20 ; (180, 0) -> -180.
 */
export function shortestAngleDiff(from, to) {
  const f = normalizeHeading(from);
  const t = normalizeHeading(to);
  if (f == null || t == null) return 0;
  return (((t - f) % 360) + 540) % 360 - 180;
}

/**
 * Linearly interpolate a heading from `from` to `to` along the SHORTEST angular
 * path, by fraction t in [0, 1]. Result normalized to [0, 360).
 */
export function interpolateHeading(from, to, t) {
  const f = normalizeHeading(from);
  const tt = Math.min(1, Math.max(0, t));
  if (f == null) return normalizeHeading(to);
  const diff = shortestAngleDiff(f, to);
  return normalizeHeading(f + diff * tt);
}

/**
 * Initial geodesic bearing (forward azimuth) from point A to point B, in
 * degrees [0, 360). Returns null if inputs are invalid or the points coincide.
 *
 * @param {number} lat1
 * @param {number} lng1
 * @param {number} lat2
 * @param {number} lng2
 */
export function bearingBetween(lat1, lng1, lat2, lng2) {
  if (
    [lat1, lng1, lat2, lng2].some((v) => typeof v !== 'number' || Number.isNaN(v))
  ) {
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

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
