/**
 * Production-grade road routing service (Captain App).
 *
 * Provider priority: Mapbox Directions API (primary) → ORS (fallback) → OSRM (last-resort).
 * Per MAPS_IMPLEMENTATION_RULES.md §12: "Road routing: Mapbox routing APIs".
 * Per rule #13: existing ORS/OSRM kept as fallbacks.
 *
 * Route model (normalized, provider-agnostic):
 *   { routeId, geometry, distanceMeters, durationSeconds, legs, steps, provider }
 */
import Constants from 'expo-constants';

const MAPBOX_DIRECTIONS_BASE = 'https://api.mapbox.com/directions/v5/mapbox/driving';
const ORS_BASE = 'https://api.openrouteservice.org/v2/directions/driving-car';
const DEFAULT_TIMEOUT_MS = 10000;
const CACHE_TTL_MS = 60000;
const CACHE_MAX_ENTRIES = 20;
const COORDINATE_PRECISION = 4;

// --- Types ---
export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  name: string;
  maneuverType: string;
  maneuverLocation: LatLng | null;
}

export interface RouteLeg {
  legIndex: number;
  distanceMeters: number;
  durationSeconds: number;
  steps: RouteStep[];
}

export interface Route {
  routeId: string | null;
  geometry: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  legs: RouteLeg[];
  steps: RouteStep[];
  provider: string | null;
  /** G6: Per-segment congestion level from Mapbox ('low'|'moderate'|'heavy'|'severe'|'unknown'). */
  congestion?: string[];
}

export interface RouteResult {
  route: Route | null;
  error: string | null;
}

export interface FetchRouteOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  skipCache?: boolean;
}

// Legacy-compatible shape
export interface LegacyRouteResult {
  coordinates: LatLng[];
  distanceKm: number;
  durationMin: number;
}

// --- Config access ---
function getMapboxToken(): string {
  return (
    (Constants.expoConfig?.extra as any)?.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ||
    ''
  );
}

function getOrsKey(): string {
  // Issue #8: Read from EAS-injected env var first, then fall back to app.json extra.
  return process.env.EXPO_PUBLIC_ORS_API_KEY || (Constants.expoConfig?.extra as any)?.EXPO_PUBLIC_ORS_API_KEY || '';
}

// --- Coordinate validation ---
function isValidLatitude(lat: number): boolean {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

function isValidLongitude(lng: number): boolean {
  return typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

function validatePoint(point: LatLng | null | undefined, label: string): { valid: boolean; error?: string } {
  if (!point || point.lat == null || point.lng == null) {
    return { valid: false, error: `${label}: missing coordinates` };
  }
  if (!isValidLatitude(point.lat) || !isValidLongitude(point.lng)) {
    return { valid: false, error: `${label}: invalid coordinates` };
  }
  return { valid: true };
}

// --- Cache ---
function roundCoord(n: number): number {
  return Number(n.toFixed(COORDINATE_PRECISION));
}

function makeCacheKey(from: LatLng, to: LatLng): string {
  return `${roundCoord(from.lat)},${roundCoord(from.lng)}-${roundCoord(to.lat)},${roundCoord(to.lng)}`;
}

const _cache = new Map<string, { route: Route; ts: number }>();

function cacheGet(key: string): Route | null {
  const entry = _cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    _cache.delete(key);
    return null;
  }
  return entry.route;
}

function cacheSet(key: string, route: Route): void {
  if (_cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = _cache.keys().next().value;
    if (oldest) _cache.delete(oldest);
  }
  _cache.set(key, { route, ts: Date.now() });
}

// --- Route model factory ---
function makeRoute(input: Partial<Route> & { provider: string }): Route {
  return {
    routeId: input.routeId || null,
    geometry: input.geometry || [],
    distanceMeters: typeof input.distanceMeters === 'number' ? input.distanceMeters : 0,
    durationSeconds: typeof input.durationSeconds === 'number' ? input.durationSeconds : 0,
    legs: Array.isArray(input.legs) ? input.legs : [],
    steps: Array.isArray(input.steps) ? input.steps : [],
    provider: input.provider,
    congestion: Array.isArray(input.congestion) ? input.congestion : undefined,
  };
}

// --- Mapbox Directions ---
async function fetchMapbox(from: LatLng, to: LatLng, signal: AbortSignal): Promise<Route | null> {
  const token = getMapboxToken();
  if (!token) return null;

  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  // G6: Request congestion annotations for traffic-colored route rendering
  const url = `${MAPBOX_DIRECTIONS_BASE}/${coords}?access_token=${token}&geometries=geojson&overview=full&steps=true&annotations=congestion`;

  const res = await fetch(url, { signal });
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) return null;
    throw new Error(`Mapbox HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!data.routes || data.routes.length === 0) return null;

  const route = data.routes[0];
  const geometry: LatLng[] = route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng }));
  const legs: RouteLeg[] = (route.legs || []).map((leg: any, i: number) => ({
    legIndex: i,
    distanceMeters: leg.distance,
    durationSeconds: leg.duration,
    steps: (leg.steps || []).map((s: any) => {
      const loc = s.maneuver?.location; // GeoJSON [lng, lat]
      return {
        instruction: s.maneuver?.instruction || '',
        distanceMeters: s.distance,
        durationSeconds: s.duration,
        name: s.name || '',
        maneuverType: s.maneuver?.type || '',
        maneuverLocation:
          Array.isArray(loc) && loc.length >= 2
            ? { lat: loc[1], lng: loc[0] }
            : null,
      };
    }),
  }));
  const steps: RouteStep[] = legs.flatMap((l) => l.steps);

  // G6: Extract congestion annotations (array of strings per geometry segment)
  const congestion: string[] | undefined = route.legs?.[0]?.annotation?.congestion;

  return makeRoute({
    routeId: `mapbox_${Date.now()}`,
    geometry,
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    legs,
    steps,
    provider: 'mapbox',
    congestion,
  });
}

// --- ORS fallback ---
async function fetchORS(from: LatLng, to: LatLng, signal: AbortSignal): Promise<Route | null> {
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

  const geometry: LatLng[] = route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng }));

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

// --- OSRM last-resort ---
async function fetchOSRM(from: LatLng, to: LatLng, signal: AbortSignal): Promise<Route | null> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url, { signal });
  const data = await res.json();

  if (data.code !== 'Ok' || !data.routes?.length) return null;

  const route = data.routes[0];
  const geometry: LatLng[] = route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng }));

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
 * Fetch an optimal route between two points.
 */
export async function fetchRoute(from: LatLng, to: LatLng, opts: FetchRouteOptions = {}): Promise<RouteResult> {
  const { signal: externalSignal, timeoutMs = DEFAULT_TIMEOUT_MS, skipCache = false } = opts;

  const originCheck = validatePoint(from, 'origin');
  if (!originCheck.valid) return { route: null, error: 'invalid_origin' };
  const destCheck = validatePoint(to, 'destination');
  if (!destCheck.valid) return { route: null, error: 'invalid_destination' };

  const cacheKey = makeCacheKey(from, to);
  if (!skipCache) {
    const cached = cacheGet(cacheKey);
    if (cached) return { route: cached, error: null };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const abortHandler = externalSignal ? () => controller.abort() : null;
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      return { route: null, error: 'aborted' };
    }
    externalSignal.addEventListener('abort', abortHandler!, { once: true });
  }
  const signal = controller.signal;

  try {
    let route = await fetchMapbox(from, to, signal);
    if (route) { cacheSet(cacheKey, route); return { route, error: null }; }

    route = await fetchORS(from, to, signal);
    if (route) { cacheSet(cacheKey, route); return { route, error: null }; }

    route = await fetchOSRM(from, to, signal);
    if (route) { cacheSet(cacheKey, route); return { route, error: null }; }

    return { route: null, error: 'no_route' };
  } catch (err: any) {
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
 * Extract legacy-compatible shape.
 */
export function routeToLegacy(route: Route | null): LegacyRouteResult | null {
  if (!route) return null;
  return {
    coordinates: route.geometry,
    distanceKm: route.distanceMeters / 1000,
    durationMin: route.durationSeconds / 60,
  };
}
