/**
 * Production-grade road routing service (User App).
 *
 * Provider priority: Mapbox Directions API (primary) → ORS (fallback) → OSRM (last-resort).
 * Per MAPS_IMPLEMENTATION_RULES.md §12: "Road routing: Mapbox routing APIs".
 * Per rule #13: existing ORS/OSRM kept as fallbacks (production-grade equivalents preserved).
 *
 * Route model (normalized, provider-agnostic):
 *   { routeId, geometry, distanceMeters, durationSeconds, legs, steps, provider }
 *
 * Features:
 *   - AbortSignal-based cancellation (stale-response protection)
 *   - Timeout handling (configurable, default 10s)
 *   - Coordinate validation (rule #22)
 *   - Empty-route / invalid-coordinate error codes
 *   - Short-lived route cache (coordinate-pair keyed, 60s TTL, max 20 entries)
 *   - Provider-selected optimal route
 */
import Constants from 'expo-constants';
import { isValidLatitude, isValidLongitude } from './location';

const MAPBOX_DIRECTIONS_BASE = 'https://api.mapbox.com/directions/v5/mapbox/driving';
const ORS_BASE = 'https://api.openrouteservice.org/v2/directions/driving-car';
const DEFAULT_TIMEOUT_MS = 10000;
const CACHE_TTL_MS = 60000;
const CACHE_MAX_ENTRIES = 20;
const COORDINATE_PRECISION = 4; // ~11m at equator — sufficient for cache keys

function getMapboxToken() {
  return (
    Constants.expoConfig?.extra?.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    ''
  );
}

function getOrsKey() {
  // Issue #8: Read from EAS-injected env var first, then fall back to app.json extra.
  return process.env.EXPO_PUBLIC_ORS_API_KEY || Constants.expoConfig?.extra?.EXPO_PUBLIC_ORS_API_KEY || '';
}

function roundCoord(n) {
  return Number(n.toFixed(COORDINATE_PRECISION));
}

function makeCacheKey(from, to) {
  return `${roundCoord(from.lat)},${roundCoord(from.lng)}-${roundCoord(to.lat)},${roundCoord(to.lng)}`;
}

// --- Route cache (LRU-ish, TTL-based) ---
const _cache = new Map();

function cacheGet(key) {
  const entry = _cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    _cache.delete(key);
    return null;
  }
  return entry.route;
}

function cacheSet(key, route) {
  if (_cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = _cache.keys().next().value;
    _cache.delete(oldest);
  }
  _cache.set(key, { route, ts: Date.now() });
}

// --- Coordinate validation ---
function validatePoint(point, label) {
  if (!point || point.lat == null || point.lng == null) {
    return { valid: false, error: `${label}: missing coordinates` };
  }
  if (!isValidLatitude(point.lat) || !isValidLongitude(point.lng)) {
    return { valid: false, error: `${label}: invalid coordinates (${point.lat}, ${point.lng})` };
  }
  return { valid: true };
}

// --- Normalized route model ---
function makeRoute({ routeId, geometry, distanceMeters, durationSeconds, legs, steps, provider }) {
  return {
    routeId: routeId || null,
    geometry: geometry || [],
    distanceMeters: typeof distanceMeters === 'number' ? distanceMeters : 0,
    durationSeconds: typeof durationSeconds === 'number' ? durationSeconds : 0,
    legs: Array.isArray(legs) ? legs : [],
    steps: Array.isArray(steps) ? steps : [],
    provider: provider || null,
  };
}

// --- Mapbox Directions API ---
async function fetchMapbox(from, to, signal) {
  const token = getMapboxToken();
  if (!token) return null;

  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `${MAPBOX_DIRECTIONS_BASE}/${coords}?access_token=${token}&geometries=geojson&overview=full&steps=true`;

  const res = await fetch(url, { signal });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) return null;
    throw new Error(`Mapbox HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!data.routes || data.routes.length === 0) return null;

  const route = data.routes[0];
  const geometry = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const legs = (route.legs || []).map((leg, i) => ({
    legIndex: i,
    distanceMeters: leg.distance,
    durationSeconds: leg.duration,
    steps: (leg.steps || []).map((s) => ({
      instruction: s.maneuver?.instruction || '',
      distanceMeters: s.distance,
      durationSeconds: s.duration,
      name: s.name || '',
    })),
  }));
  const steps = legs.flatMap((l) => l.steps);

  return makeRoute({
    routeId: `mapbox_${Date.now()}`,
    geometry,
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    legs,
    steps,
    provider: 'mapbox',
  });
}

// --- ORS fallback ---
async function fetchORS(from, to, signal) {
  const apiKey = getOrsKey();
  if (!apiKey) return null;

  const res = await fetch(ORS_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: apiKey },
    body: JSON.stringify({ coordinates: [[from.lng, from.lat], [to.lng, to.lat]] }),
    signal,
  });

  if (!res.ok) return null;

  const data = await res.json();
  const route = data.routes?.[0];
  if (!route) return null;

  const geometry = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));

  return makeRoute({
    routeId: `ors_${Date.now()}`,
    geometry,
    distanceMeters: route.summary.distance,
    durationSeconds: route.summary.duration,
    legs: [],
    steps: [],
    provider: 'ors',
  });
}

// --- OSRM last-resort fallback ---
async function fetchOSRM(from, to, signal) {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url, { signal });
  const data = await res.json();

  if (data.code !== 'Ok' || !data.routes?.length) return null;

  const route = data.routes[0];
  const geometry = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));

  return makeRoute({
    routeId: `osrm_${Date.now()}`,
    geometry,
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    legs: [],
    steps: [],
    provider: 'osrm',
  });
}

/**
 * Error codes returned on failure:
 * - 'invalid_origin'
 * - 'invalid_destination'
 * - 'timeout'
 * - 'aborted'
 * - 'no_route'
 * - 'network'
 */

/**
 * Fetch an optimal route between two points.
 *
 * @param {{ lat: number, lng: number }} from - Origin
 * @param {{ lat: number, lng: number }} to   - Destination
 * @param {{ signal?: AbortSignal, timeoutMs?: number, skipCache?: boolean }} [opts]
 * @returns {Promise<{ route: object|null, error: string|null }>}
 */
export async function fetchRoute(from, to, opts = {}) {
  const { signal: externalSignal, timeoutMs = DEFAULT_TIMEOUT_MS, skipCache = false } = opts;

  // Validate coordinates
  const originCheck = validatePoint(from, 'origin');
  if (!originCheck.valid) return { route: null, error: 'invalid_origin' };
  const destCheck = validatePoint(to, 'destination');
  if (!destCheck.valid) return { route: null, error: 'invalid_destination' };

  // Cache lookup
  const cacheKey = makeCacheKey(from, to);
  if (!skipCache) {
    const cached = cacheGet(cacheKey);
    if (cached) return { route: cached, error: null };
  }

  // Timeout + external abort
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const abortHandler = externalSignal ? () => controller.abort() : null;
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      return { route: null, error: 'aborted' };
    }
    externalSignal.addEventListener('abort', abortHandler, { once: true });
  }
  const signal = controller.signal;

  try {
    // Mapbox (primary)
    let route = await fetchMapbox(from, to, signal);
    if (route) {
      cacheSet(cacheKey, route);
      return { route, error: null };
    }

    // ORS (fallback)
    route = await fetchORS(from, to, signal);
    if (route) {
      cacheSet(cacheKey, route);
      return { route, error: null };
    }

    // OSRM (last-resort)
    route = await fetchOSRM(from, to, signal);
    if (route) {
      cacheSet(cacheKey, route);
      return { route, error: null };
    }

    return { route: null, error: 'no_route' };
  } catch (err) {
    if (err.name === 'AbortError') {
      if (externalSignal?.aborted) return { route: null, error: 'aborted' };
      return { route: null, error: 'timeout' };
    }
    return { route: null, error: 'network' };
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal && abortHandler) {
      externalSignal.removeEventListener('abort', abortHandler);
    }
  }
}

/**
 * Convenience: extract the legacy-compatible shape for callers that only need
 * coordinates + distanceKm + durationMin (backwards-compatible).
 */
export function routeToLegacy(route) {
  if (!route) return null;
  return {
    coordinates: route.geometry,
    distanceKm: route.distanceMeters / 1000,
    durationMin: route.durationSeconds / 60,
  };
}
