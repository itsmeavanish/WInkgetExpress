/**
 * mapMatching.ts — Client-side road-snapping engine.
 *
 * Snaps raw GPS coordinates to the nearest point on the active route polyline.
 * This prevents the vehicle puck from appearing on buildings, parks, or the
 * wrong side of a divided road — the single biggest visual quality gap vs
 * Google Maps.
 *
 * Algorithm:
 *   1. For each GPS fix, find the closest point on every segment of the route
 *      polyline (orthogonal projection onto line segments, not just vertices).
 *   2. Use heading to disambiguate when the route doubles back near the captain.
 *   3. Only snap if the projected distance < OFF_ROUTE_THRESHOLD_M. Beyond that,
 *      fall back to raw GPS (the captain is probably off-route).
 *   4. Return the snapped position, interpolated heading along the segment,
 *      and the index of the closest segment (so completed/remaining split is free).
 *
 * Performance: O(N) per GPS fix where N = number of route segments. For a typical
 * city route (500-2000 points), this takes < 1ms. For highway routes with 5000+
 * points, we use a spatial cursor that searches outward from the last-known index.
 */

// ─── Types ──────────────────────────────────────────────────────────────────

export interface LatLng {
  lat: number;
  lng: number;
}

export interface SnapResult {
  /** Snapped position on the polyline (road-matched). */
  snappedLat: number;
  snappedLng: number;
  /** Bearing of the road segment at the snap point (degrees, [0, 360)). */
  snappedHeading: number;
  /** Index of the polyline segment [i, i+1] that the point was snapped to. */
  segmentIndex: number;
  /** Fractional progress along the matched segment [0, 1]. */
  segmentFraction: number;
  /** Distance from raw GPS to snapped point (meters). */
  snapDistanceMeters: number;
  /** Whether the snap was valid (< threshold). If false, raw GPS should be used. */
  isSnapped: boolean;
}

// ─── Config ─────────────────────────────────────────────────────────────────

/** Max distance from route to snap. Beyond this, consider captain off-route. */
const OFF_ROUTE_SNAP_THRESHOLD_M = 50;

/** When heading is available, penalize segments whose bearing differs from
 *  the captain's heading by more than this (degrees). */
const HEADING_PENALTY_THRESHOLD_DEG = 90;

/** Heading penalty weight (meters). Added to the snap distance if the segment
 *  bearing differs too much from the captain's heading. */
const HEADING_PENALTY_M = 30;

/** Spatial cursor search radius: how many segments forward/backward from the
 *  last-known index to search before falling back to full scan. */
const CURSOR_SEARCH_RADIUS = 80;

// ─── Math Helpers ───────────────────────────────────────────────────────────

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const R_EARTH_M = 6371000;

function toRad(deg: number): number {
  return deg * DEG2RAD;
}

/** Haversine distance in meters between two lat/lng points. */
function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Forward bearing from point A to point B in degrees [0, 360). */
function bearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * RAD2DEG) + 360) % 360;
}

/** Shortest angular difference (signed, degrees, range (-180, 180]). */
function angleDiff(a: number, b: number): number {
  return ((b - a + 540) % 360) - 180;
}

/**
 * Project a point P onto the line segment AB. Returns the fraction t along AB
 * [0, 1] and the projected lat/lng. Uses a flat-earth approximation for the
 * projection (valid for short segments < ~10km, which route segments always are).
 */
function projectOntoSegment(
  pLat: number, pLng: number,
  aLat: number, aLng: number,
  bLat: number, bLng: number,
): { t: number; projLat: number; projLng: number } {
  // Flat-earth delta vectors (degrees, scaled by cos(lat) for longitude)
  const cosLat = Math.cos(toRad((aLat + bLat) / 2));
  const dx = (bLng - aLng) * cosLat;
  const dy = bLat - aLat;
  const px = (pLng - aLng) * cosLat;
  const py = pLat - aLat;

  const segLenSq = dx * dx + dy * dy;
  if (segLenSq < 1e-14) {
    // A and B are the same point
    return { t: 0, projLat: aLat, projLng: aLng };
  }

  // Clamp t to [0, 1] so the projection stays within the segment
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / segLenSq));

  return {
    t,
    projLat: aLat + t * dy,
    projLng: aLng + t * dx / cosLat,
  };
}

// ─── Map Matcher ────────────────────────────────────────────────────────────

/**
 * Stateful map matcher. Maintains a spatial cursor for O(1) amortized matching.
 * Create one per active navigation session.
 */
export class MapMatcher {
  private routeGeometry: LatLng[] = [];
  private lastSegmentIndex = 0;
  private segmentBearings: number[] = [];

  /**
   * Set the active route polyline. Must be called whenever the route changes
   * (initial route, reroute, destination update).
   */
  setRoute(geometry: LatLng[]): void {
    this.routeGeometry = geometry;
    this.lastSegmentIndex = 0;

    // Pre-compute segment bearings (one-time cost)
    this.segmentBearings = [];
    for (let i = 0; i < geometry.length - 1; i++) {
      this.segmentBearings.push(
        bearingDeg(geometry[i].lat, geometry[i].lng, geometry[i + 1].lat, geometry[i + 1].lng)
      );
    }
  }

  /**
   * Reset the cursor (e.g. on reroute).
   */
  reset(): void {
    this.lastSegmentIndex = 0;
  }

  /**
   * Snap a raw GPS coordinate to the nearest point on the route polyline.
   *
   * @param lat - Raw GPS latitude
   * @param lng - Raw GPS longitude
   * @param heading - Captain's current heading (degrees, optional). Used for
   *   disambiguation when the route doubles back.
   * @returns SnapResult with snapped position, heading, segment index, and validity.
   */
  snap(lat: number, lng: number, heading?: number | null): SnapResult {
    const geom = this.routeGeometry;
    const n = geom.length;

    if (n < 2) {
      return {
        snappedLat: lat,
        snappedLng: lng,
        snappedHeading: heading ?? 0,
        segmentIndex: 0,
        segmentFraction: 0,
        snapDistanceMeters: 0,
        isSnapped: false,
      };
    }

    let bestDist = Infinity;
    let bestIdx = 0;
    let bestT = 0;
    let bestProjLat = lat;
    let bestProjLng = lng;

    // Search outward from the last-known segment (spatial cursor)
    const startIdx = Math.max(0, this.lastSegmentIndex - CURSOR_SEARCH_RADIUS);
    const endIdx = Math.min(n - 1, this.lastSegmentIndex + CURSOR_SEARCH_RADIUS);

    let searchedCursor = false;

    const evaluateSegment = (i: number) => {
      const a = geom[i];
      const b = geom[i + 1];
      const { t, projLat, projLng } = projectOntoSegment(lat, lng, a.lat, a.lng, b.lat, b.lng);
      let dist = haversineMeters(lat, lng, projLat, projLng);

      // Heading-aware penalty: if the captain's heading is > 90° away from the
      // segment's bearing, add a penalty to discourage snapping to a parallel
      // road or a segment the captain is driving away from.
      if (heading != null && this.segmentBearings[i] !== undefined) {
        const diff = Math.abs(angleDiff(heading, this.segmentBearings[i]));
        if (diff > HEADING_PENALTY_THRESHOLD_DEG) {
          dist += HEADING_PENALTY_M;
        }
      }

      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
        bestT = t;
        bestProjLat = projLat;
        bestProjLng = projLng;
      }
    };

    // First pass: cursor-local search
    for (let i = startIdx; i < endIdx; i++) {
      evaluateSegment(i);
    }
    searchedCursor = true;

    // If cursor search found nothing close, fall back to full scan
    if (bestDist > OFF_ROUTE_SNAP_THRESHOLD_M && searchedCursor) {
      for (let i = 0; i < n - 1; i++) {
        if (i >= startIdx && i < endIdx) continue; // already searched
        evaluateSegment(i);
      }
    }

    // Update cursor for next call
    this.lastSegmentIndex = bestIdx;

    const isSnapped = bestDist <= OFF_ROUTE_SNAP_THRESHOLD_M;

    // Snapped heading: use the segment bearing, optionally blended toward next
    // segment at the end of the current segment for smoother transitions.
    let snappedHeading = this.segmentBearings[bestIdx] ?? heading ?? 0;
    if (isSnapped && bestT > 0.8 && bestIdx + 1 < this.segmentBearings.length) {
      // Blend heading toward next segment for smooth turns
      const nextBearing = this.segmentBearings[bestIdx + 1];
      const blendT = (bestT - 0.8) / 0.2; // 0→1 over last 20% of segment
      const diff = angleDiff(snappedHeading, nextBearing);
      snappedHeading = ((snappedHeading + diff * blendT) + 360) % 360;
    }

    return {
      snappedLat: isSnapped ? bestProjLat : lat,
      snappedLng: isSnapped ? bestProjLng : lng,
      snappedHeading: isSnapped ? snappedHeading : (heading ?? 0),
      segmentIndex: bestIdx,
      segmentFraction: bestT,
      snapDistanceMeters: bestDist,
      isSnapped,
    };
  }
}

/**
 * Compute the distance along the polyline from the start up to a given
 * segment index + fractional progress. Used for computing "completed distance"
 * for the route progress display.
 */
export function distanceAlongPolyline(
  geometry: LatLng[],
  segmentIndex: number,
  segmentFraction: number,
): number {
  let dist = 0;
  for (let i = 0; i < segmentIndex && i < geometry.length - 1; i++) {
    dist += haversineMeters(geometry[i].lat, geometry[i].lng, geometry[i + 1].lat, geometry[i + 1].lng);
  }
  // Add fractional part of the current segment
  if (segmentIndex < geometry.length - 1) {
    const segLen = haversineMeters(
      geometry[segmentIndex].lat, geometry[segmentIndex].lng,
      geometry[segmentIndex + 1].lat, geometry[segmentIndex + 1].lng,
    );
    dist += segLen * segmentFraction;
  }
  return dist;
}
